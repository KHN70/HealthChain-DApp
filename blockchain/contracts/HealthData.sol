// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title HealthData
 * @author CN6035 Student
 * @notice A decentralised health data management contract that allows patients
 *         to store encrypted health records (referenced via IPFS CIDs) on-chain,
 *         and to grant or revoke read access to authorised medical practitioners.
 * @dev    Inherits OpenZeppelin AccessControl for role-based permission management.
 *         Records themselves are never stored in plain text on-chain; only the
 *         content-addressed IPFS hash (CID) is stored, ensuring data privacy.
 *
 *         Role hierarchy:
 *         - DEFAULT_ADMIN_ROLE  : Contract deployer; can grant/revoke any role.
 *         - DOCTOR_ROLE         : Granted to verified medical practitioners by the admin.
 *         - PATIENT_ROLE        : Granted to registered patients by the admin.
 *
 *         Authorisation flow:
 *         1. Admin deploys the contract and becomes DEFAULT_ADMIN_ROLE.
 *         2. Admin assigns PATIENT_ROLE and DOCTOR_ROLE to respective accounts.
 *         3. A patient calls grantAccess() to allow a specific doctor to read their records.
 *         4. A patient calls revokeAccess() at any time to remove that doctor's access.
 *         5. Authorised doctors (or the patient themselves) call getRecords() to retrieve data.
 */
contract HealthData is AccessControl {

    // -------------------------------------------------------------------------
    //  Role Definitions
    // -------------------------------------------------------------------------

    /// @dev Role identifier for verified medical practitioners.
    bytes32 public constant DOCTOR_ROLE  = keccak256("DOCTOR_ROLE");

    /// @dev Role identifier for registered patients.
    bytes32 public constant PATIENT_ROLE = keccak256("PATIENT_ROLE");

    // -------------------------------------------------------------------------
    //  Data Structures
    // -------------------------------------------------------------------------

    /**
     * @notice Represents a single health record stored on-chain.
     * @dev    The actual health data is encrypted off-chain and pinned to IPFS.
     *         Only the content identifier (CID) is stored here, minimising
     *         gas costs and protecting patient privacy.
     *
     * @param cid         The IPFS Content Identifier (CID) pointing to the
     *                    encrypted health record stored on IPFS.
     * @param timestamp   Unix timestamp (seconds since epoch) recorded at the
     *                    moment the record was added to the blockchain.
     * @param description A brief, human-readable label for the record
     *                    (e.g. "Blood Test – March 2025"). This field is
     *                    intentionally kept minimal; sensitive detail must
     *                    reside within the encrypted IPFS document.
     */
    struct HealthRecord {
        string  cid;
        uint256 timestamp;
        string  description;
    }

    // -------------------------------------------------------------------------
    //  State Variables
    // -------------------------------------------------------------------------

    /**
     * @notice Maps each patient address to their ordered list of health records.
     * @dev    Records are append-only; there is no deletion function by design
     *         to provide an immutable audit trail in line with clinical governance
     *         best practices.
     */
    mapping(address => HealthRecord[]) private _records;

    /**
     * @notice Tracks which doctors are authorised to read a given patient's records.
     * @dev    Outer key: patient address.
     *         Inner key: doctor address.
     *         Value    : true  = access granted, false = access revoked / never granted.
     *
     *         This two-level mapping gives each patient fine-grained, per-doctor
     *         control over who may view their medical history.
     */
    mapping(address => mapping(address => bool)) public authorised;

    // -------------------------------------------------------------------------
    //  Events
    // -------------------------------------------------------------------------

    /**
     * @notice Emitted whenever a patient successfully adds a new health record.
     * @param  patient   The address of the patient who added the record.
     * @param  cid       The IPFS CID of the newly stored record.
     * @param  timestamp The block timestamp at which the record was created.
     */
    event RecordAdded(
        address indexed patient,
        string          cid,
        uint256         timestamp
    );

    /**
     * @notice Emitted when a patient grants read access to a doctor.
     * @param  patient The patient granting access.
     * @param  doctor  The doctor being granted access.
     */
    event AccessGranted(address indexed patient, address indexed doctor);

    /**
     * @notice Emitted when a patient revokes read access from a doctor.
     * @param  patient The patient revoking access.
     * @param  doctor  The doctor whose access is revoked.
     */
    event AccessRevoked(address indexed patient, address indexed doctor);

    // -------------------------------------------------------------------------
    //  Custom Errors
    // -------------------------------------------------------------------------

    /// @dev Thrown when an address does not hold the PATIENT_ROLE.
    error NotAPatient(address caller);

    /// @dev Thrown when caller is neither the record owner nor an authorised doctor.
    error AccessDenied(address caller, address owner);

    /// @dev Thrown when a provided CID string is empty.
    error EmptyCID();

    /// @dev Thrown when a provided description string is empty.
    error EmptyDescription();

    /// @dev Thrown when granting access to an address that is not a registered doctor.
    error NotADoctor(address account);

    // -------------------------------------------------------------------------
    //  Constructor
    // -------------------------------------------------------------------------

    /**
     * @notice Deploys the HealthData contract and assigns the deployer the
     *         DEFAULT_ADMIN_ROLE, giving them full authority to manage all roles.
     * @dev    No patients or doctors are registered at deployment time; the admin
     *         must explicitly call grantRole(PATIENT_ROLE, ...) and
     *         grantRole(DOCTOR_ROLE, ...) for each participant.
     */
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    // -------------------------------------------------------------------------
    //  Core Record Functions
    // -------------------------------------------------------------------------

    /**
     * @notice Allows a registered patient to append a new health record to their
     *         personal on-chain record log.
     * @dev    The caller must hold PATIENT_ROLE. The function captures the current
     *         block timestamp automatically so the patient cannot tamper with the
     *         record date. A RecordAdded event is emitted to enable efficient
     *         off-chain indexing via services such as The Graph.
     *
     *         Gas consideration: storing strings on-chain is relatively expensive.
     *         CIDs are typically 46–59 bytes (CIDv0/CIDv1), while descriptions
     *         should be kept concise by the application layer.
     *
     * @param  _cid         The IPFS Content Identifier of the encrypted health
     *                      document. Must be a non-empty string.
     * @param  _description A short, plain-language label identifying the record
     *                      (e.g. "Annual Blood Panel"). Must be non-empty.
     *
     * @custom:throws NotAPatient   If the caller does not hold PATIENT_ROLE.
     * @custom:throws EmptyCID      If _cid is an empty string.
     * @custom:throws EmptyDescription If _description is an empty string.
     */
    function addRecord(string memory _cid, string memory _description)
        external
        onlyRole(PATIENT_ROLE)
    {
        if (bytes(_cid).length == 0)         revert EmptyCID();
        if (bytes(_description).length == 0) revert EmptyDescription();

        HealthRecord memory newRecord = HealthRecord({
            cid:         _cid,
            timestamp:   block.timestamp,
            description: _description
        });

        _records[msg.sender].push(newRecord);

        emit RecordAdded(msg.sender, _cid, block.timestamp);
    }

    /**
     * @notice Retrieves the complete array of health records belonging to a
     *         specified patient address.
     * @dev    Access is restricted to two categories of caller:
     *           1. The patient themselves (msg.sender == _owner).
     *           2. A holder of DOCTOR_ROLE who has been explicitly authorised
     *              by the patient via grantAccess().
     *
     *         The function is marked `view` since it does not modify state.
     *         Returning the full array is acceptable for this academic context;
     *         a production system should implement pagination to avoid hitting
     *         block gas limits for patients with large record sets.
     *
     * @param  _owner The patient address whose records are being requested.
     * @return        An in-memory array of HealthRecord structs for _owner.
     *
     * @custom:throws AccessDenied If the caller is neither the owner nor an
     *                             authorised doctor for that patient.
     */
    function getRecords(address _owner)
        external
        view
        returns (HealthRecord[] memory)
    {
        bool isOwner             = (msg.sender == _owner);
        bool isDoctorAuthorised  = hasRole(DOCTOR_ROLE, msg.sender) && authorised[_owner][msg.sender];

        if (!isOwner && !isDoctorAuthorised) {
            revert AccessDenied(msg.sender, _owner);
        }

        return _records[_owner];
    }

    // -------------------------------------------------------------------------
    //  Access Control Functions
    // -------------------------------------------------------------------------

    /**
     * @notice Allows a patient to grant read access over their health records to
     *         a specific, registered doctor.
     * @dev    The caller must hold PATIENT_ROLE. The target doctor must already
     *         hold DOCTOR_ROLE; this prevents patients from accidentally granting
     *         access to arbitrary addresses that are not verified practitioners.
     *         Emits AccessGranted upon success.
     *
     * @param  _doctor The address of the doctor to be granted access. Must be a
     *                 registered doctor (i.e. currently holding DOCTOR_ROLE).
     *
     * @custom:throws NotAPatient  If the caller does not hold PATIENT_ROLE.
     * @custom:throws NotADoctor   If _doctor does not hold DOCTOR_ROLE.
     */
    function grantAccess(address _doctor)
        external
        onlyRole(PATIENT_ROLE)
    {
        if (!hasRole(DOCTOR_ROLE, _doctor)) revert NotADoctor(_doctor);

        authorised[msg.sender][_doctor] = true;

        emit AccessGranted(msg.sender, _doctor);
    }

    /**
     * @notice Allows a patient to revoke a previously granted doctor's read access
     *         to their health records.
     * @dev    The caller must hold PATIENT_ROLE. Revoking access that was never
     *         granted is a no-op (sets false → false) but still emits the event,
     *         providing a clear audit trail of patient intent. This is consistent
     *         with the principle of transparent immutable logs on public blockchains.
     *
     * @param  _doctor The address of the doctor whose access is to be revoked.
     *
     * @custom:throws NotAPatient If the caller does not hold PATIENT_ROLE.
     */
    function revokeAccess(address _doctor)
        external
        onlyRole(PATIENT_ROLE)
    {
        authorised[msg.sender][_doctor] = false;

        emit AccessRevoked(msg.sender, _doctor);
    }

    // -------------------------------------------------------------------------
    //  View / Utility Functions
    // -------------------------------------------------------------------------

    /**
     * @notice Returns the total number of health records stored for a given patient.
     * @dev    This is a convenience function for front-end applications that need
     *         a count before fetching individual records (e.g. to render pagination).
     *         No access restriction is applied here as the count alone reveals no
     *         protected health information.
     *
     * @param  _owner The patient address to query.
     * @return        The number of records currently stored for _owner.
     */
    function getRecordCount(address _owner)
        external
        view
        returns (uint256)
    {
        return _records[_owner].length;
    }

    /**
     * @notice Checks whether a specific doctor is currently authorised to access
     *         a specific patient's health records.
     * @dev    Returns the raw value from the authorised mapping. Useful for front-end
     *         gating logic and for third-party auditing of access states without
     *         triggering sensitive record retrieval.
     *
     * @param  _patient The patient address.
     * @param  _doctor  The doctor address.
     * @return          True if the doctor has been granted access by the patient,
     *                  false otherwise.
     */
    function isAuthorised(address _patient, address _doctor)
        external
        view
        returns (bool)
    {
        return authorised[_patient][_doctor];
    }
}
