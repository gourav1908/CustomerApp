import PushNotification from "react-native-push-notification";

export const showLocalNotification = (title: string, message: string) => {
  PushNotification.localNotification({
    channelId: "rides-channel",
    title,
    message,
    playSound: true,
    soundName: "default",
    priority: "high",
  });
};
