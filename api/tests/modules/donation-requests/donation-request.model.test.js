import assert from "node:assert/strict";
import test from "node:test";

import DonationRequest from "../../../src/modules/donation-requests/models/donation-request.model.js";
import { getBangladeshDateOnly } from "../../../src/modules/donation-requests/donation-request-date.js";

const requestInput = (overrides = {}) => ({
  requesterId: "request-owner",
  requesterName: "Request Owner",
  requesterEmail: "owner@example.com",
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: new Date(`${getBangladeshDateOnly()}T00:00:00.000Z`),
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
  ...overrides,
});

test("Mongoose validates assigned donor snapshots and their null defaults", async () => {
  const unassigned = new DonationRequest(requestInput());
  assert.equal(unassigned.assignedDonorId, null);
  await unassigned.validate();

  const assigned = new DonationRequest(
    requestInput({
      status: "inprogress",
      assignedDonorId: "assigned-donor",
      assignedDonorName: "Assigned Donor",
      assignedDonorEmail: "assigned@example.com",
    }),
  );
  await assigned.validate();

  const incompleteAssignment = new DonationRequest(
    requestInput({
      assignedDonorId: "assigned-donor",
      assignedDonorName: "Assigned Donor",
    }),
  );
  await assert.rejects(
    incompleteAssignment.validate(),
    (error) => Boolean(error.errors.assignedDonorId),
  );
});

test("Mongoose rejects donation dates before the Bangladesh calendar date", async () => {
  const request = new DonationRequest(
    requestInput({ donationDate: new Date("1900-01-01T00:00:00.000Z") }),
  );

  await assert.rejects(
    request.validate(),
    (error) => Boolean(error.errors.donationDate),
  );
});
