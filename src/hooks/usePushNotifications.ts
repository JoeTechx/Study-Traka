import { useState, useEffect, useCallback } from "react";
import {
  savePushSubscription,
  deletePushSubscription,
} from "@/lib/supabase/reminderActions";
import { toast } from "sonner";

type PushStatus = "unsupported" | "denied" | "granted" | "default" | "loading";

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/sw.js");
  if (!existing) {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  }
  return await navigator.serviceWorker.ready;
}

export function usePushNotifications() {
  const [status, setStatus] = useState<PushStatus>("loading");
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );

  useEffect(() => {
    let mounted = true;

    async function checkPermission() {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (mounted) setStatus("unsupported");
        return;
      }

      const permission = Notification.permission;
      if (permission === "denied") {
        if (mounted) setStatus("denied");
        return;
      }

      try {
        const registration = await ensureServiceWorkerRegistration();
        const existingSub = await registration.pushManager.getSubscription();
        if (!mounted) return;

        if (permission === "granted" && existingSub) {
          setSubscription(existingSub);
          setStatus("granted");
        } else {
          setStatus("default");
        }
      } catch (err) {
        console.error("Service worker check error:", err);
        if (mounted) setStatus("unsupported");
      }
    }

    checkPermission();
    return () => {
      mounted = false;
    };
  }, []);

  const subscribe = useCallback(async (): Promise<boolean> => {
    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        toast.error("Push notifications are not supported in this browser");
        return false;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "default");
        toast.error("Notification permission denied");
        return false;
      }

      const registration = await ensureServiceWorkerRegistration();

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        console.error("VAPID public key not configured");
        toast.error("Push notifications not configured");
        return false;
      }

      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            vapidPublicKey,
          ) as BufferSource,
        });
      }

      const keys = sub.toJSON().keys;
      if (!keys?.p256dh || !keys?.auth) {
        toast.error("Failed to get subscription keys");
        return false;
      }

      const result = await savePushSubscription({
        endpoint: sub.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      });

      if (result.success) {
        setSubscription(sub);
        setStatus("granted");
        toast.success("Browser notifications enabled");
        return true;
      } else {
        toast.error(result.error || "Failed to save subscription");
        return false;
      }
    } catch (error) {
      console.error("Push subscription error:", error);
      toast.error("Failed to enable notifications");
      return false;
    }
  }, []);

  const unsubscribe = useCallback(async (): Promise<boolean> => {
    try {
      let targetSub = subscription;
      if (!targetSub && "serviceWorker" in navigator) {
        const registration = await ensureServiceWorkerRegistration();
        targetSub = await registration.pushManager.getSubscription();
      }

      if (!targetSub) {
        setStatus("default");
        return true;
      }

      await targetSub.unsubscribe();
      await deletePushSubscription(targetSub.endpoint);

      setSubscription(null);
      setStatus("default");
      toast.success("Browser notifications disabled");
      return true;
    } catch (error) {
      console.error("Push unsubscribe error:", error);
      toast.error("Failed to disable notifications");
      return false;
    }
  }, [subscription]);

  return {
    status,
    subscription,
    subscribe,
    unsubscribe,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
