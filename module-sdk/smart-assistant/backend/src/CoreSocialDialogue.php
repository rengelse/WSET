<?php
declare(strict_types=1);
namespace WSET;
/** Neutral language for universal turns; legacy property-specific copy stays in HumanDialogue. */
final class CoreSocialDialogue {
    public static function thanks(string $message):bool {
        $s=trim($message);
        return (bool)preg_match('~^(?:takk(?: skal du ha| for hjelpen)?|tusen takk|thank(?:s| you)(?: so much)?|gracias|muchas gracias|danke(?: schön)?|tak(?: skal du have)?|kiitos|merci(?: beaucoup)?|bedankt|dziękuję|dzieki|tack(?: så mycket)?|спасибо|благодарю)[.!\s]*$~iu',$s);
    }
    public static function greeting(string $message):bool {
        return (bool)preg_match('~^(?:hei|hallo|hello|hi|hola|hej|moi|terve|bonjour|salut|hoi|cześć|dzień dobry|привет|здравствуйте)[.!\s]*$~iu',trim($message));
    }
    public static function text(string $locale,string $kind):string {
        $rows=[
            'nb'=>['Hei! Hva kan jeg hjelpe deg med?','Bare hyggelig!','Jeg er ikke helt sikker på hva du mener. Kan du si litt mer?','Det språket er ikke tilgjengelig her.'],
            'en'=>['Hello! How can I help?','You’re welcome!','I’m not quite sure what you mean. Could you tell me a little more?','That language is not available here.'],
            'es'=>['¡Hola! ¿En qué puedo ayudarte?','¡De nada!','No estoy seguro de entenderte. ¿Puedes contarme un poco más?','Ese idioma no está disponible aquí.'],
            'de'=>['Hallo! Wie kann ich helfen?','Gern geschehen!','Das habe ich nicht ganz verstanden. Kannst du etwas mehr dazu sagen?','Diese Sprache ist hier nicht verfügbar.'],
            'da'=>['Hej! Hvad kan jeg hjælpe med?','Selv tak!','Jeg er ikke helt sikker på, hvad du mener. Kan du fortælle lidt mere?','Det sprog er ikke tilgængeligt her.'],
            'fi'=>['Hei! Miten voin auttaa?','Ole hyvä!','En aivan ymmärtänyt. Voitko kertoa hieman lisää?','Tämä kieli ei ole täällä käytettävissä.'],
            'fr'=>['Bonjour ! Comment puis-je vous aider ?','Avec plaisir !','Je ne suis pas sûr de comprendre. Pouvez-vous préciser ?','Cette langue n’est pas disponible ici.'],
            'nl'=>['Hallo! Waarmee kan ik helpen?','Graag gedaan!','Ik begrijp het niet helemaal. Kun je iets meer vertellen?','Die taal is hier niet beschikbaar.'],
            'pl'=>['Dzień dobry! W czym mogę pomóc?','Nie ma za co!','Nie do końca rozumiem. Czy możesz powiedzieć coś więcej?','Ten język nie jest tutaj dostępny.'],
            'sv'=>['Hej! Vad kan jag hjälpa dig med?','Varsågod!','Jag är inte riktigt säker på vad du menar. Kan du berätta lite mer?','Det språket är inte tillgängligt här.'],
            'ru'=>['Здравствуйте! Чем могу помочь?','Пожалуйста!','Не совсем понял вопрос. Можете рассказать подробнее?','Этот язык здесь недоступен.'],
        ];
        return $rows[Locale::base($locale)][match($kind){'welcome'=>0,'thanks'=>1,'language_unavailable'=>3,default=>2}];
    }
}
