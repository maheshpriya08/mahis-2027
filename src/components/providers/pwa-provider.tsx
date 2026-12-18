"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface PwaContextValue {
  canInstall: boolean;
  installApp: () => Promise<void>;
  notificationPermission: NotificationPermission | "unsupported";
  pushSupported: boolean;
  pushSubscribed: boolean;
  requestNotificationPermission: () => Promise<NotificationPermission | "unsupported">;
  subscribeToPush: () => Promise<{ ok: boolean; error?: string }>;
  unsubscribeFromPush: () => Promise<void>;
  sendTestPush: () => Promise<{ ok: boolean; sent?: number; error?: string }>;
  sendBrowserNotification: (title: string, body: string, url?: string) => void;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  installApp: async () => {},
  notificationPermission: "unsupported",
  pushSupported: false,
  pushSubscribed: false,
  requestNotificationPermission: async () => "unsupported",
  subscribeToPush: async () => ({ ok: false }),
  unsubscribeFromPush: async () => {},
  sendTestPush: async () => ({ ok: false }),
  sendBrowserNotification: () => {},
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  useEffect(() => {
    const hasPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
    setPushSupported(hasPush);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(async (reg) => {
          if (hasPush && reg.pushManager) {
            const existing = await reg.pushManager.getSubscription();
            setPushSubscribed(Boolean(existing));
          }
        })
        .catch(() => {
          // Ignore service worker registration errors in unsupported environments
        });
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const installApp = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const subscribeToPush = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
      if (!vapidKey) {
        return { ok: false, error: "VAPID public key is not configured." };
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return {
          ok: false,
          error:
            "Push notifications require installing the app to your Home Screen on iPhone (iOS 16.4+) or a supported browser.",
        };
      }

      if (Notification.permission === "default") {
        const perm = await Notification.requestPermission();
        setNotificationPermission(perm);
        if (perm !== "granted") {
          return { ok: false, error: "Notification permission was not granted." };
        }
      } else if (Notification.permission === "denied") {
        return {
          ok: false,
          error: "Notifications are blocked in device/browser settings.",
        };
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }

      const subJson = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, error: err.error || "Failed to save push subscription." };
      }

      setPushSubscribed(true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Could not enable push notifications.",
      };
    }
  }, []);

  const unsubscribeFromPush = useCallback(async () => {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
    }
    setPushSubscribed(false);
  }, []);

  const sendTestPush = useCallback(async (): Promise<{
    ok: boolean;
    sent?: number;
    error?: string;
  }> => {
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || "Test push failed" };
    }
    return { ok: true, sent: data.sent };
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    if (result === "granted") {
      await subscribeToPush();
    }
    return result;
  }, [subscribeToPush]);

  const sendBrowserNotification = useCallback(
    (title: string, body: string, url: string = "/") => {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      ) {
        return;
      }

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then((registration) => {
            if (registration.showNotification) {
              return registration.showNotification(title, {
                body,
                icon: "/icons/icon-192.png",
                data: { url },
              });
            }
            new Notification(title, { body, icon: "/icons/icon-192.png" });
          })
          .catch(() => {
            new Notification(title, { body, icon: "/icons/icon-192.png" });
          });
      } else {
        new Notification(title, { body, icon: "/icons/icon-192.png" });
      }
    },
    []
  );

  return (
    <PwaContext.Provider
      value={{
        canInstall: Boolean(installPrompt),
        installApp,
        notificationPermission,
        pushSupported,
        pushSubscribed,
        requestNotificationPermission,
        subscribeToPush,
        unsubscribeFromPush,
        sendTestPush,
        sendBrowserNotification,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
