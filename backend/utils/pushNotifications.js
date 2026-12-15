// utils/pushNotifications.js
// Sends mobile push notifications via Expo's Push API (works for both iOS APNs
// and Android FCM without extra server SDKs). Fire-and-forget safe: never throws
// into callers so a push failure can never break orders, payments, or vouchers.
const axios = require("axios");
const Users = require("../models/Users");

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_TOKEN_RX = /^Expo(?:nent)?PushToken\[.+\]$/;

const isValidExpoToken = (token) =>
  typeof token === "string" && EXPO_TOKEN_RX.test(token.trim());

/**
 * Send a push notification to all registered devices for a single user.
 * @param {string} userId MongoDB _id of the recipient user
 * @param {{ title: string, body: string, data?: Record<string, any> }} payload
 */
const sendPushToUser = async (userId, { title, body, data = {} }) => {
  if (!userId || !title || !body) return;
  try {
    const user = await Users.findById(userId, "pushTokens").lean();
    const tokens = (user?.pushTokens || []).filter(isValidExpoToken);
    if (!tokens.length) return;

    const messages = tokens.map((to) => ({
      to,
      sound: "default",
      title: String(title),
      body: String(body),
      data,
      priority: "high",
      channelId: "default",
    }));

    // Expo accepts up to 100 messages per request
    const invalidTokens = [];
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const res = await axios.post(EXPO_PUSH_URL, chunk, {
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        timeout: 10000,
      });

      const tickets = Array.isArray(res.data?.data) ? res.data.data : [];
      tickets.forEach((ticket, idx) => {
        if (
          ticket?.status === "error" &&
          ticket?.details?.error === "DeviceNotRegistered"
        ) {
          invalidTokens.push(chunk[idx].to);
        }
      });
    }

    if (invalidTokens.length) {
      await Users.updateOne(
        { _id: userId },
        { $pull: { pushTokens: { $in: invalidTokens } } }
      ).catch(() => {});
    }
  } catch (err) {
    console.warn("sendPushToUser failed:", err.response?.data || err.message);
  }
};

module.exports = { sendPushToUser, isValidExpoToken };
