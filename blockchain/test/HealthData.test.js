// test/HealthData.test.js
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

// Setup fresh contract instance and test accounts
async function deployFixture() {
  const [admin, patient, doctor, stranger] = await ethers.getSigners();

  const HealthDataFactory = await ethers.getContractFactory("HealthData");
  const healthData = await HealthDataFactory.deploy();

  const DEFAULT_ADMIN_ROLE = await healthData.DEFAULT_ADMIN_ROLE();
  const PATIENT_ROLE = await healthData.PATIENT_ROLE();
  const DOCTOR_ROLE = await healthData.DOCTOR_ROLE();

  return {
    healthData,
    admin,
    patient,
    doctor,
    stranger,
    DEFAULT_ADMIN_ROLE,
    PATIENT_ROLE,
    DOCTOR_ROLE,
  };
}

const SAMPLE_CID = "QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx";
const SAMPLE_DESCRIPTION = "Annual Blood Panel - January 2026";

describe("HealthData Contract", function () {

  describe("Deployment", function () {
    it("Should assign admin role to deployer", async function () {
      const { healthData, admin, DEFAULT_ADMIN_ROLE } = await loadFixture(deployFixture);
      expect(await healthData.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.be.true;
    });

    it("Should not assign roles by default", async function () {
      const { healthData, admin, PATIENT_ROLE } = await loadFixture(deployFixture);
      expect(await healthData.hasRole(PATIENT_ROLE, admin.address)).to.be.false;
    });
  });

  describe("Role Management", function () {
    it("Admin can grant and revoke roles", async function () {
      const { healthData, admin, patient, PATIENT_ROLE } = await loadFixture(deployFixture);
      
      // Test granting role
      await healthData.connect(admin).grantRole(PATIENT_ROLE, patient.address);
      expect(await healthData.hasRole(PATIENT_ROLE, patient.address)).to.be.true;

      // Test revoking role
      await healthData.connect(admin).revokeRole(PATIENT_ROLE, patient.address);
      expect(await healthData.hasRole(PATIENT_ROLE, patient.address)).to.be.false;
    });

    it("Non-admin cannot grant roles", async function () {
      const { healthData, stranger, patient, PATIENT_ROLE, DEFAULT_ADMIN_ROLE } = await loadFixture(deployFixture);
      
      await expect(
        healthData.connect(stranger).grantRole(PATIENT_ROLE, patient.address)
      ).to.be.revertedWithCustomError(healthData, "AccessControlUnauthorizedAccount")
        .withArgs(stranger.address, DEFAULT_ADMIN_ROLE);
    });
  });

  describe("addRecord", function () {
    // Setup helper: grants patient role before tests
    async function patientReadyFixture() {
      const base = await deployFixture();
      await base.healthData.connect(base.admin).grantRole(base.PATIENT_ROLE, base.patient.address);
      return base;
    }

    it("Authorized patient can add record", async function () {
      const { healthData, patient } = await loadFixture(patientReadyFixture);
      const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

      await expect(
        healthData.connect(patient).addRecord(SAMPLE_CID, SAMPLE_DESCRIPTION)
      ).to.emit(healthData, "RecordAdded")
        .withArgs(patient.address, SAMPLE_CID, anyValue);
    });

    it("Should revert on empty inputs", async function () {
      const { healthData, patient } = await loadFixture(patientReadyFixture);
      
      await expect(healthData.connect(patient).addRecord("", "Desc"))
        .to.be.revertedWithCustomError(healthData, "EmptyCID");
        
      await expect(healthData.connect(patient).addRecord("CID", ""))
        .to.be.revertedWithCustomError(healthData, "EmptyDescription");
    });

    it("Unauthorized user cannot add record", async function () {
      const { healthData, stranger, PATIENT_ROLE } = await loadFixture(patientReadyFixture);
      
      await expect(
        healthData.connect(stranger).addRecord(SAMPLE_CID, SAMPLE_DESCRIPTION)
      ).to.be.revertedWithCustomError(healthData, "AccessControlUnauthorizedAccount")
        .withArgs(stranger.address, PATIENT_ROLE);
    });
  });

  describe("Access Control Logic", function () {
    // Setup helper: seeds data and roles for access tests
    async function seededFixture() {
      const base = await deployFixture();
      await base.healthData.connect(base.admin).grantRole(base.PATIENT_ROLE, base.patient.address);
      await base.healthData.connect(base.admin).grantRole(base.DOCTOR_ROLE, base.doctor.address);
      await base.healthData.connect(base.patient).addRecord(SAMPLE_CID, SAMPLE_DESCRIPTION);
      return base;
    }

    it("Patient can read own records", async function () {
      const { healthData, patient } = await loadFixture(seededFixture);
      const records = await healthData.connect(patient).getRecords(patient.address);
      expect(records.length).to.equal(1);
    });

    it("Doctor access is denied until granted by patient", async function () {
      const { healthData, patient, doctor } = await loadFixture(seededFixture);
      
      // Initial access should be blocked
      await expect(
        healthData.connect(doctor).getRecords(patient.address)
      ).to.be.revertedWithCustomError(healthData, "AccessDenied");

      // Grant access and verify read ability
      await healthData.connect(patient).grantAccess(doctor.address);
      const records = await healthData.connect(doctor).getRecords(patient.address);
      expect(records.length).to.equal(1);
    });

    it("Revoking access blocks further reads", async function () {
      const { healthData, patient, doctor } = await loadFixture(seededFixture);
      
      await healthData.connect(patient).grantAccess(doctor.address);
      await healthData.connect(patient).revokeAccess(doctor.address);

      await expect(
        healthData.connect(doctor).getRecords(patient.address)
      ).to.be.revertedWithCustomError(healthData, "AccessDenied");
    });
  });
});