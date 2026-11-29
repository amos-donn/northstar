import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No ISR/ISR cache: the landing page is fully prerendered and every route that
// matters (audit, provider, preview) is dynamic, so the adapter needs no R2
// incremental cache binding.
export default defineCloudflareConfig({});
