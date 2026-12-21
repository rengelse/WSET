<?php
declare(strict_types=1);
/** Clear only assistant dialogue state; preserve PHP session security/rate-limiting. */
function wsetAssistantResetConversation(array &$session):void {
    unset($session['wset_assistant_conversation'], $session['wset_assistant_context'], $session['wset_assistant_scope']);
}
