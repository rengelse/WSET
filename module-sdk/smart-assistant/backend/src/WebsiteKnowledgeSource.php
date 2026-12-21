<?php
declare(strict_types=1);
namespace WSET;
/** Common website source boundary. Implementations need not provide any catalogue. */
interface WebsiteKnowledgeSource {
    public function website():array;
    public function published():array;
}
