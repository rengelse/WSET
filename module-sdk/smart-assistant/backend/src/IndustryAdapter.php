<?php
declare(strict_types=1);
namespace WSET;
/** Universal adapter v1 boundary. No HTTP, session, frontend or execution side effects. */
interface IndustryAdapter {
    public function id(): string;
    /** Supported capability IDs, independent of the current project's published inventory. */
    public function capabilities(): array;
    /** Handle a domain turn, or return null to defer to the common engine.
     * Input and output are private normalized values. Context belongs to this adapter only.
     * Locale is an active short code. Return answer, intent, capability and domain context.
     * Optional catalogueRefs and actions require CatalogueEvidenceSource. Core validates and resolves all references.
     */
    public function respond(string $message, string $locale, array $context, array $capabilities): ?array;
}
