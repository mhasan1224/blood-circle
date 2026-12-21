import assert from "node:assert/strict";
import test from "node:test";

import { isApprovedAvatarUrl } from "../../../src/modules/users/avatar-url.js";

test("accepts approved HTTPS i.ibb.co avatar URLs", () => {
  for (const value of [
    "https://i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co:443/abc123/avatar.png?size=large",
  ]) {
    assert.equal(isApprovedAvatarUrl(value), true, value);
  }
});

test("rejects backslashes anywhere and unapproved avatar URLs", () => {
  for (const value of [
    "https://i.ibb.co/abc\\def/avatar.png",
    "https://i.ibb.co\\abc/avatar.png",
    "http://i.ibb.co/abc123/avatar.png",
    "https://sub.i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co:8443/abc123/avatar.png",
    "https://user:password@i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co/abc123/avatar.png ",
  ]) {
    assert.equal(isApprovedAvatarUrl(value), false, value);
  }
});
