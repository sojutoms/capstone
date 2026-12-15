import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { BASE_URL } from "../api/config";

// Show banner, list entry, and play sound even when the app is in the foreground.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotificationsAsync(authToken) {
  if (!authToken) return null;

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#D4AF37",
      });
    }

    if (!Device.isDevice) {
      // Simulators/emulators cannot receive real APNs/FCM push tokens.
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    if (!projectId) {
      console.warn("Push notifications: missing EAS projectId in app.json");
      return null;
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenResponse?.data;
    if (!pushToken) return null;

    await fetch(`${BASE_URL}/user/push-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "auth-token": authToken,
      },
      body: JSON.stringify({ token: pushToken }),
    }).catch(() => {});

    return pushToken;
  } catch (err) {
    console.warn("registerForPushNotificationsAsync failed:", err?.message || err);
    return null;
  }
}

export async function unregisterPushTokenAsync(authToken, pushToken) {
  if (!authToken || !pushToken) return;
  try {
    await fetch(`${BASE_URL}/user/push-token`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "auth-token": authToken,
      },
      body: JSON.stringify({ token: pushToken }),
    });
  } catch {}
}
