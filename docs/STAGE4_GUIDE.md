# Stage 4 feature migration: handover, files and printing

This is a migration reference for the Windows desktop branch, not a claim that these workflows are already hosted in WebView2.

## Handover and billing

Preserve the distinction between packing and actual handover. Use confirmed quantities, revision references, immutable price snapshots, transaction/idempotency protections and an audit history. Paid voids, refunds, tax treatment, numbering and real invoice behavior require explicit clinic policy before activation. Development uses synthetic bills and payments only.

## Patient files

Keep files private by default, scoped to patient and optional visit, versioned on replacement and protected by server-side authorization. Validate type, size and content; prevent path traversal and public static serving. Include file bytes and metadata in a consistent tested backup/restore plan.

## Printing

Allow an authorized user to select a specific prescription revision and permitted attachments. A print request is not proof that paper was produced. Verify Windows/WebView2 print behavior against target printers, paper sizes and clinic templates before making production claims.

## Desktop boundary

Use host-owned APIs and the selected local persistence strategy. Do not add remote access, LAN printing services or network clients as part of this migration. See [the implementation plan](STAGE4_5_IMPLEMENTATION_PLAN.md).
