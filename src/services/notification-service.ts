export const notificationService = {
  getPermissionState(): NotificationPermission | "unsupported" {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }

    return Notification.permission;
  },

  async requestPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }

    return Notification.requestPermission();
  },

  show(title: string) {
    if (this.getPermissionState() !== "granted") return;
    try {
      new Notification(title, { icon: "/icons/monilog-white.png" });
    } catch {
      // Android only allows this from a service worker; the in-app message is enough.
    }
  }
};

