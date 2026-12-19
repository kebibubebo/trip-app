import { settle, type Balance } from "@/lib/domain/expenses";

self.onmessage = (event: MessageEvent<Balance[]>) => {
  self.postMessage(settle(event.data));
};
