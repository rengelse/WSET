<?php
declare(strict_types=1);
namespace WSET;
/** Narrow contextual knowledge actions and partial evidence. Never generates missing facts. */
final class ContextualKnowledge {
  private const MORE=[
    'nb'=>'Jeg har ikke flere bekreftede opplysninger om dette i den publiserte kilden.',
    'en'=>'The published source does not provide any further confirmed details.',
    'es'=>'La fuente publicada no aporta más detalles confirmados.',
    'de'=>'Die veröffentlichte Quelle enthält keine weiteren bestätigten Angaben.',
    'da'=>'Den offentliggjorte kilde har ingen flere bekræftede oplysninger.',
    'fi'=>'Julkaistu lähde ei sisällä enempää vahvistettuja tietoja.',
    'fr'=>'La source publiée ne donne pas d’autres précisions confirmées.',
    'nl'=>'De gepubliceerde bron bevat geen verdere bevestigde details.',
    'pl'=>'Opublikowane źródło nie zawiera dalszych potwierdzonych informacji.',
    'sv'=>'Den publicerade källan innehåller inga ytterligare bekräftade uppgifter.',
    'ru'=>'В опубликованном источнике нет дополнительных подтверждённых сведений.'
  ];
  private const READ=[
    'nb'=>'Du kan lese mer på siden:', 'en'=>'You can read the source page:',
    'es'=>'Puedes consultar la página:', 'de'=>'Du kannst die Seite nachlesen:',
    'da'=>'Du kan læse kildesiden:', 'fi'=>'Voit lukea lähdesivun:',
    'fr'=>'Vous pouvez consulter la page :', 'nl'=>'Je kunt de bronpagina lezen:',
    'pl'=>'Możesz przeczytać stronę źródłową:', 'sv'=>'Du kan läsa källsidan:',
    'ru'=>'Вы можете прочитать страницу источника:'
  ];
  private const NO_LINK=[
    'nb'=>'Jeg har en publisert kilde om dette, men ingen verifisert lenke å vise.',
    'en'=>'I have a published source for this, but no verified link to show.',
    'es'=>'Tengo una fuente publicada, pero no un enlace verificado.',
    'de'=>'Ich habe eine veröffentlichte Quelle, aber keinen geprüften Link.',
    'da'=>'Jeg har en offentliggjort kilde, men intet bekræftet link.',
    'fi'=>'Julkaistu lähde löytyy, mutta vahvistettua linkkiä ei ole.',
    'fr'=>'La source est publiée, mais aucun lien vérifié n’est disponible.',
    'nl'=>'Er is een gepubliceerde bron, maar geen geverifieerde link.',
    'pl'=>'Mam opublikowane źródło, ale bez zweryfikowanego linku.',
    'sv'=>'Det finns en publicerad källa, men ingen verifierad länk.',
    'ru'=>'Есть опубликованный источник, но нет проверенной ссылки.'
  ];
  private const PATTERNS=[
    'nb'=>'(?:hvor kan jeg lese mer|hvor finner jeg (?:siden|informasjon(?:en)?)|har dere en lenke|vis (?:meg )?kilden|er det mer informasjon|vet dere mer om dette)',
    'en'=>'(?:where can i read more|where is (?:the )?(?:page|source)|do you have a link|show (?:me )?the source|is there more information|do you know more about this)',
    'es'=>'(?:dónde puedo leer más|donde puedo leer mas|dónde está la página|tienen un enlace|muéstrame la fuente|hay más información)',
    'de'=>'(?:wo kann ich mehr lesen|wo finde ich die seite|habt ihr einen link|zeig mir die quelle|gibt es weitere informationen)',
    'da'=>'(?:hvor kan jeg læse mere|hvor finder jeg siden|har i et link|vis mig kilden|er der mere information)',
    'fi'=>'(?:mistä voin lukea lisää|missä sivu on|onko linkkiä|näytä lähde|onko lisätietoja)',
    'fr'=>'(?:où puis-je en lire plus|où trouver la page|avez-vous un lien|montrez-moi la source|y a-t-il plus d.informations)',
    'nl'=>'(?:waar kan ik meer lezen|waar vind ik de pagina|hebben jullie een link|toon de bron|is er meer informatie)',
    'pl'=>'(?:gdzie mogę przeczytać więcej|gdzie znajdę stronę|macie link|pokaż źródło|czy są dodatkowe informacje)',
    'sv'=>'(?:var kan jag läsa mer|var hittar jag sidan|har ni en länk|visa källan|finns det mer information)',
    'ru'=>'(?:где можно прочитать подробнее|где найти страницу|у вас есть ссылка|покажи источник|есть ли больше информации)'
  ];
  public static function match(string $message,array $context,array $docs,string $locale):?array {
    $lang=Locale::base($locale);
    if(!preg_match('~^\s*[¿¡]?(?:'.(self::PATTERNS[$lang]??'(?!)').')\s*[?.!؟]*\s*$~iu',$message))return null;
    $focus=$context['knowledge_focus']??null;
    if(!is_array($focus)||($focus['kind']??null)!=='published'||!is_string($focus['id']??null))return null;
    foreach($docs as $doc){
      if(($doc['id']??null)!==$focus['id']||($doc['published']??false)!==true)continue;
      $tr=$doc['translations'][$lang]??null;
      if(!is_array($tr)||!is_string($tr['title']??null)||!is_string($tr['body']??null)||trim($tr['body'])==='')return null;
      $url=$doc['url']??null;
      $url=is_string($url)&&preg_match('~^/(?!/)[a-zA-Z0-9/_#.-]{1,200}$~D',$url)?$url:null;
      $isLink=(bool)preg_match('~(?:hvor|where|dónde|donde|wo |hvor|mistä|missä|où|waar|gdzie|var |где|lenke|link|enlace|länk|ссылка|quelle|source|kilden|källan|źródło|источник|pagina|página|seite|siden|sivu|page|stron|страниц)~iu',$message);
      $answer=$isLink?($url!==null?(self::READ[$lang].' '.$tr['title']):(self::NO_LINK[$lang])):(self::MORE[$lang]);
      $context['last_intent']='knowledge_context';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['answer'=>$answer,'intent'=>'knowledge_context','context'=>$context,'items'=>[],
        'sources'=>[['id'=>$doc['id'],'title'=>$tr['title'],'url'=>$url]]];
    }
    return null;
  }
}
