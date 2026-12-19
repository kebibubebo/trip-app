"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function TripUpdates({
  shared,
  personal,
}: {
  shared: string;
  personal: string;
}) {
  const router = useRouter();
  useEffect(() => {
    let disposed = false;
    let last = 0;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    let disconnect: (() => void) | undefined;
    const connected = new Set<string>();
    function refresh() {
      if (disposed || document.hidden || waiting) return;
      waiting = setTimeout(
        () => {
          waiting = undefined;
          if (disposed || document.hidden) return;
          last = Date.now();
          router.refresh();
        },
        Math.max(200, 1500 - (Date.now() - last)),
      );
    }
    const poll = setInterval(() => {
      if (connected.size < 2) refresh();
    }, 12000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (url && key?.startsWith("sb_publishable_") && shared && personal) {
      void import("@supabase/supabase-js")
        .then(({ createClient }) => {
          if (disposed) return;
          const client = createClient(url, key, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false,
            },
          });
          disconnect = () => {
            void client.removeAllChannels();
          };
          for (const topic of [shared, personal]) {
            client
              .channel("trip:" + topic)
              .on("broadcast", { event: "refresh" }, refresh)
              .subscribe((status) => {
                if (disposed) return;
                if (status === "SUBSCRIBED") {
                  connected.add(topic);
                  if (connected.size === 2) refresh();
                } else connected.delete(topic);
              });
          }
        })
        .catch(() => connected.clear());
    }
    return () => {
      disposed = true;
      clearTimeout(waiting);
      clearInterval(poll);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      disconnect?.();
    };
  }, [router, shared, personal]);
  return null;
}
