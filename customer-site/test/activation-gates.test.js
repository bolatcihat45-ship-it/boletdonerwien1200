import test from "node:test";
import assert from "node:assert/strict";
import { channelConfigured, getPublicStatus, secretMatches } from "../api/_lib/config.js";

test("all live-order channels remain closed unless every preflight flag is set", () => {
  const keys = [
    "DATABASE_URL", "DATABASE_SCHEMA_READY", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TELEGRAM_TESTED",
    "PRIVACY_NOTICE_UPDATED", "ORDER_RETENTION_REVIEWED", "MENU_VERIFIED", "ORDERS_ENABLED", "VOICE_ORDERS_ENABLED",
    "ORDER_RETENTION_DAYS", "VAPI_WEBHOOK_TOKEN", "VAPI_PHONE_ROUTE_VERIFIED", "WEBSITE_ORDERS_ENABLED", "SITE_ORIGIN"
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    keys.forEach((key) => { delete process.env[key]; });
    assert.equal(channelConfigured("phone"), false);
    assert.equal(channelConfigured("website"), false);
    assert.deepEqual(getPublicStatus().orders, { phone: false, website: false });
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

test("orders stay disabled until the AI menu and website prices are verified together", () => {
  const values = {
    DATABASE_URL: "postgres://test.invalid/bolet",
    DATABASE_SCHEMA_READY: "true",
    TELEGRAM_BOT_TOKEN: "test-token",
    TELEGRAM_CHAT_ID: "123",
    TELEGRAM_TESTED: "true",
    PRIVACY_NOTICE_UPDATED: "true",
    ORDER_RETENTION_REVIEWED: "true",
    MENU_VERIFIED: "false",
    ORDER_RETENTION_DAYS: "30",
    ORDERS_ENABLED: "true",
    VOICE_ORDERS_ENABLED: "true",
    VAPI_WEBHOOK_TOKEN: "test-vapi-token",
    VAPI_PHONE_ROUTE_VERIFIED: "true"
  };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, values);
    assert.equal(channelConfigured("phone"), false);
    assert.equal(getPublicStatus().preflight.menuVerified, false);
    process.env.MENU_VERIFIED = "true";
    assert.equal(channelConfigured("phone"), true);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("auth requires the configured Bearer scheme and compares exact secrets", () => {
  assert.equal(secretMatches("Bearer sample-secret", "sample-secret"), true);
  assert.equal(secretMatches("sample-secret", "sample-secret"), false);
  assert.equal(secretMatches("Bearer wrong", "sample-secret"), false);
  assert.equal(secretMatches("Bearer sample-secret", ""), false);
});
