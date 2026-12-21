<?php
declare(strict_types=1);
namespace WSET;
/** Explicit language selection only; keep the web protocol and search session unchanged. */
final class DialogueLanguage {
 public const CODES=['no','en','es','de','da','fi','fr','nl','pl','sv','ru'];
 public static function requested(string $message):?string {
  if(!preg_match('~^(?:(?:kan (?:vi|du) (?:snakke|svare|skrive)|jeg vil (?:snakke|ha svar)|svar|snakk|skriv|bytt språk|can (?:we|you) (?:speak|talk|reply|answer|write)|please (?:reply|answer|speak|switch)|(?:reply|answer|speak|switch)(?: to)?|(?:på|in))\s*(?:på|in|til|to)?\s+)?(norsk|norwegian|engelsk|english|spansk|spanish|español|tysk|german|deutsch|dansk|danish|finsk|finnish|suomi|fransk|french|français|nederlandsk|dutch|nederlands|polsk|polish|polski|svensk|swedish|russisk|russian|русский)(?:\s+(?:please|takk))?[?.! ]*$~iu',trim($message),$m))return null;
  return match(mb_strtolower_compat($m[1])){'norsk','norwegian'=>'no','engelsk','english'=>'en','spansk','spanish','español'=>'es','tysk','german','deutsch'=>'de','dansk','danish'=>'da','finsk','finnish','suomi'=>'fi','fransk','french','français'=>'fr','nederlandsk','dutch','nederlands'=>'nl','polsk','polish','polski'=>'pl','svensk','swedish'=>'sv','russisk','russian','русский'=>'ru',default=>null};
 }
 public static function code(string $site,string $message,array $context,array $active):string {
  $base=Locale::base($site);$site=$base==='nb'?'no':$base;
  $requested=self::requested($message);$previous=$context['dialogue_language']??null;
  if($requested!==null&&in_array($requested,$active,true))return $requested;
  return is_string($previous)&&in_array($previous,$active,true)&&in_array($previous,self::CODES,true)?$previous:$site;
 }
 public static function confirm(string $code):string {return ['no'=>'Ja, vi kan fortsette på norsk. Hva ønsker du hjelp med?','en'=>'Of course! We can continue in English. How can I help?','es'=>'¡Claro! Podemos continuar en español. ¿En qué puedo ayudarte?','de'=>'Gerne! Wir können auf Deutsch weitermachen. Wie kann ich helfen?','da'=>'Selvfølgelig! Vi kan fortsætte på dansk.','fi'=>'Totta kai! Voimme jatkaa suomeksi.','fr'=>'Bien sûr ! Nous pouvons continuer en français.','nl'=>'Natuurlijk! We kunnen in het Nederlands verdergaan.','pl'=>'Oczywiście! Możemy kontynuować po polsku.','sv'=>'Självklart! Vi kan fortsätta på svenska.','ru'=>'Конечно! Мы можем продолжить на русском.'][$code];}
}
