import { createConfig, http, injected } from "wagmi";
import { chain, rpcUrl } from "@/lib/config";

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  transports: {
    [chain.id]: http(rpcUrl),
  },
  ssr: true,
});
