"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaContextValue {
  canInstall: boolean;
  installApp: () => Promise<void>;
  notificationPermission: NotificationPermission | "unsupported";
  requestNotificationPermission: () => Promise<NotificationPermission | "unsupported">;
  sendBrowserNotification: (title: string, body: string, url?: string) => void;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  installApp: async () => {},
  notificationPermission: "unsupported",
  requestNotificationPermission: async () => "unsupported",
  sendBrowserNotification: () => {},
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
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

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    return result;
  }, []);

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
        requestNotificationPermission,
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
