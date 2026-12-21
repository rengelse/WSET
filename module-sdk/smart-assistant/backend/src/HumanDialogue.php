<?php
declare(strict_types=1);
namespace WSET;
/** Light, deterministic social dialogue. Never asserts access to unverified facts. */
final class HumanDialogue {
    private const MESSAGES = [
      'nb'=>[
        'thanks'=>['Bare hyggelig! Si fra hvis du vil se nærmere på en bolig eller en tjeneste.','Selvfølgelig! Jeg hjelper gjerne videre med boliger eller tjenester.'],
        'uncertain'=>['Det er helt greit å være usikker. Vi kan begynne med det som betyr mest for deg: pris, beliggenhet eller størrelse.','Vi trenger ikke bestemme alt nå. Er det pris, område eller boligtype du helst vil avklare først?'],
        'unknown_property'=>['Jeg er ikke sikker på hva du mener. Vil du endre boligsøket, eller spør du om en av boligene på listen?','Jeg fikk ikke helt tak i spørsmålet. Mener du en av boligene vi fant, eller ønsker du å endre søket?'],
        'unknown_service'=>['Jeg er usikker på hva du ønsker å vite om tjenesten. Vil du ha en beskrivelse eller finne en kontaktperson?','Gjelder spørsmålet hva tjenesten omfatter, eller hvem du kan kontakte?'],
        'summary_empty'=>'Vi har ikke satt noen konkrete boligkriterier ennå. Vi kan starte med område eller budsjett.',
        'summary_intro'=>'Så langt har vi disse boligkriteriene:',
        'summary_end'=>'Du kan endre ett eller flere av dem når som helst.',
      ],
      'en'=>[
        'thanks'=>['You’re welcome! I can help further with properties or services.','Glad to help. Let me know if you want to look closer at a property or service.'],
        'uncertain'=>['That’s fine. We can start with what matters most: price, location or space.','No need to decide everything yet. Would you rather start with budget, area or property type?'],
        'unknown_property'=>['I’m not sure I understood. Do you want to change your search or ask about one of the listed properties?','Could you clarify whether you mean a property we found or a change to the search?'],
        'unknown_service'=>['Would you like to know what this service includes or who to contact?','I’m not quite sure which part you mean: the service itself or a contact person?'],
        'summary_empty'=>'We have not set any specific property criteria yet. We could start with location or budget.',
        'summary_intro'=>'So far, these are your property criteria:',
        'summary_end'=>'You can change any of them whenever you like.',
      ],
      'es'=>[
        'thanks'=>['¡De nada! Puedo ayudarte con viviendas o servicios.','Encantado de ayudar. Si quieres, seguimos con las viviendas o los servicios.'],
        'uncertain'=>['No pasa nada. Podemos empezar por lo más importante: precio, zona o espacio.','No hace falta decidirlo todo ahora. ¿Prefieres empezar por presupuesto, zona o tipo de vivienda?'],
        'unknown_property'=>['No estoy seguro de haberte entendido. ¿Quieres modificar la búsqueda o preguntar por una vivienda de la lista?','¿Te refieres a una vivienda encontrada o quieres cambiar los filtros?'],
        'unknown_service'=>['¿Quieres saber qué incluye el servicio o con quién contactar?','No tengo claro si preguntas por el servicio o por la persona de contacto.'],
        'summary_empty'=>'Aún no hemos definido criterios de búsqueda. Podemos empezar por la zona o el presupuesto.',
        'summary_intro'=>'Hasta ahora, estos son tus criterios:',
        'summary_end'=>'Puedes modificarlos cuando quieras.',
      ],
      'de'=>['thanks'=>['Gern geschehen! Ich helfe Ihnen gerne weiter.'],'uncertain'=>['Das ist in Ordnung. Was ist Ihnen wichtiger: Preis, Lage oder Größe?'],'unknown_property'=>['Meinen Sie eine gefundene Immobilie oder möchten Sie die Suche ändern?'],'unknown_service'=>['Geht es um den Leistungsumfang oder um eine Kontaktperson?'],'summary_empty'=>'Wir haben noch keine konkreten Suchkriterien festgelegt.','summary_intro'=>'Bisher gelten diese Suchkriterien:','summary_end'=>'Sie können die Kriterien jederzeit ändern.'],
      'da'=>['thanks'=>['Det var så lidt! Jeg hjælper gerne videre.'],'uncertain'=>['Det er helt fint. Er pris, beliggenhed eller plads vigtigst?'],'unknown_property'=>['Mener du en bolig på listen, eller vil du ændre søgningen?'],'unknown_service'=>['Vil du vide mere om tjenesten eller en kontaktperson?'],'summary_empty'=>'Vi har endnu ikke fastlagt konkrete boligkrav.','summary_intro'=>'Indtil videre har vi disse kriterier:','summary_end'=>'Du kan ændre dem når som helst.'],
      'fi'=>['thanks'=>['Ole hyvä! Autan mielelläni lisää.'],'uncertain'=>['Ei haittaa. Mikä on tärkeintä: hinta, sijainti vai koko?'],'unknown_property'=>['Tarkoitatko löytynyttä asuntoa vai haluatko muuttaa hakua?'],'unknown_service'=>['Haluatko tietää palvelusta vai yhteyshenkilöstä?'],'summary_empty'=>'Emme ole vielä määrittäneet hakuehtoja.','summary_intro'=>'Hakuehdot tähän mennessä:','summary_end'=>'Voit muuttaa niitä milloin tahansa.'],
      'fr'=>['thanks'=>['Avec plaisir ! Je peux vous aider davantage.'],'uncertain'=>['Aucun problème. Votre priorité est-elle le prix, le secteur ou la surface ?'],'unknown_property'=>['Parlez-vous d’un bien trouvé ou souhaitez-vous modifier la recherche ?'],'unknown_service'=>['Souhaitez-vous des détails sur le service ou un contact ?'],'summary_empty'=>'Nous n’avons pas encore défini de critères précis.','summary_intro'=>'Voici vos critères jusqu’à présent :','summary_end'=>'Vous pouvez les modifier à tout moment.'],
      'nl'=>['thanks'=>['Graag gedaan! Ik help u graag verder.'],'uncertain'=>['Geen probleem. Wat is het belangrijkst: prijs, locatie of ruimte?'],'unknown_property'=>['Bedoelt u een gevonden woning of wilt u de zoekopdracht aanpassen?'],'unknown_service'=>['Wilt u weten wat de dienst inhoudt of wie u kunt contacteren?'],'summary_empty'=>'We hebben nog geen concrete zoekcriteria ingesteld.','summary_intro'=>'Dit zijn tot nu toe uw criteria:','summary_end'=>'U kunt ze op elk moment wijzigen.'],
      'pl'=>['thanks'=>['Nie ma za co! Chętnie pomogę dalej.'],'uncertain'=>['To zrozumiałe. Co jest najważniejsze: cena, lokalizacja czy metraż?'],'unknown_property'=>['Czy chodzi o znalezioną nieruchomość, czy o zmianę kryteriów wyszukiwania?'],'unknown_service'=>['Czy chcesz poznać zakres usługi, czy osobę do kontaktu?'],'summary_empty'=>'Nie ustaliliśmy jeszcze kryteriów wyszukiwania.','summary_intro'=>'Dotychczasowe kryteria:','summary_end'=>'Możesz je zmienić w dowolnym momencie.'],
      'sv'=>['thanks'=>['Varsågod! Jag hjälper gärna till vidare.'],'uncertain'=>['Det är helt okej. Är pris, område eller storlek viktigast?'],'unknown_property'=>['Menar du en bostad på listan eller vill du ändra sökningen?'],'unknown_service'=>['Vill du veta mer om tjänsten eller få en kontaktperson?'],'summary_empty'=>'Vi har inte angett några specifika sökkriterier ännu.','summary_intro'=>'Hittills har vi dessa kriterier:','summary_end'=>'Du kan ändra dem när som helst.'],
      'ru'=>['thanks'=>['Пожалуйста! С радостью помогу дальше.'],'uncertain'=>['Это нормально. Что важнее: цена, расположение или площадь?'],'unknown_property'=>['Вы спрашиваете о найденном объекте или хотите изменить параметры поиска?'],'unknown_service'=>['Вас интересует состав услуги или контактное лицо?'],'summary_empty'=>'Мы пока не задали конкретные критерии поиска.','summary_intro'=>'Текущие критерии поиска:','summary_end'=>'Вы можете изменить их в любой момент.'],
    ];
    public static function classify(string $message):?string {
      $s=trim($message);
      if(CoreSocialDialogue::thanks($s)) return 'thanks';
      if(preg_match('~^(?:jeg vet ikke(?: helt hvor jeg skal begynne)?|jeg er usikker|usikker|ikke sikker|i don.t know|not sure|i.m unsure|no sé|no estoy seguro|ich weiß nicht|ich bin unsicher|jeg ved ikke|en tiedä|je ne sais pas|ik weet het niet|nie wiem|nie jestem pewien|jag vet inte|не знаю|я не уверен)[.!\s]*$~iu',$s)) return 'uncertain';
      if(preg_match('~^(?:hva (?:har vi|ser vi etter|var kriteriene mine)|oppsummer (?:søket|ønskene)|hvilke kriterier|what (?:are we looking for|have we decided)|summari[sz]e (?:our )?(?:search|criteria)|qué (?:buscamos|hemos decidido)|resume (?:la búsqueda|los criterios)|was suchen wir|zusammenfassung der suche|podsumuj (?:wyszukiwanie|kryteria)|jakie mamy kryteria|что мы ищем|напомни критерии|vilka kriterier)[?!.\s]*$~iu',$s)) return 'summary';
      return null;
    }
    public static function response(string $kind,string $locale,array $context):string {
      $lang=Locale::base($locale);$dict=self::MESSAGES[$lang]??self::MESSAGES['en'];
      if($kind==='summary') return self::summary($dict,$lang,(array)($context['criteria']??[]));
      $choices=$dict[$kind]??$dict['thanks'];
      if(!is_array($choices)) return (string)$choices;
      // Alternation is deterministic per-session, never random; repeat detection is testable.
      $index=(int)($context['social_reply_counts'][$kind]??0)%count($choices);
      return $choices[$index];
    }
    private static function summary(array $dict,string $lang,array $criteria):string {
      if(!$criteria)return $dict['summary_empty'];
      $labels=[
        'nb'=>['city'=>'område','max_price'=>'makspris','min_bedrooms'=>'minst soverom','min_area_m2'=>'minst areal','pool'=>'basseng','type'=>'boligtype','max_beach_m'=>'maks strandavstand'],
        'en'=>['city'=>'area','max_price'=>'maximum price','min_bedrooms'=>'minimum bedrooms','min_area_m2'=>'minimum floor area','pool'=>'pool','type'=>'property type','max_beach_m'=>'maximum beach distance'],
        'es'=>['city'=>'zona','max_price'=>'precio máximo','min_bedrooms'=>'dormitorios mínimos','min_area_m2'=>'superficie mínima','pool'=>'piscina','type'=>'tipo de vivienda','max_beach_m'=>'distancia máxima a la playa'],
        'de'=>['city'=>'Ort','max_price'=>'Höchstpreis','min_bedrooms'=>'Schlafzimmer mindestens','min_area_m2'=>'Mindestfläche','pool'=>'Pool','type'=>'Immobilientyp','max_beach_m'=>'maximale Strandentfernung'],
        'da'=>['city'=>'område','max_price'=>'maksimalpris','min_bedrooms'=>'minimum soveværelser','min_area_m2'=>'minimum areal','pool'=>'pool','type'=>'boligtype','max_beach_m'=>'maks. strandafstand'],
        'fi'=>['city'=>'alue','max_price'=>'enimmäishinta','min_bedrooms'=>'vähintään makuuhuonetta','min_area_m2'=>'vähimmäispinta-ala','pool'=>'allas','type'=>'asuntotyyppi','max_beach_m'=>'enimmäisetäisyys rannalle'],
        'fr'=>['city'=>'zone','max_price'=>'prix maximum','min_bedrooms'=>'chambres minimum','min_area_m2'=>'surface minimum','pool'=>'piscine','type'=>'type de bien','max_beach_m'=>'distance max. plage'],
        'nl'=>['city'=>'regio','max_price'=>'maximumprijs','min_bedrooms'=>'minimum slaapkamers','min_area_m2'=>'minimumoppervlakte','pool'=>'zwembad','type'=>'woningtype','max_beach_m'=>'max. strandafstand'],
        'pl'=>['city'=>'obszar','max_price'=>'maksymalna cena','min_bedrooms'=>'min. sypialnie','min_area_m2'=>'min. powierzchnia','pool'=>'basen','type'=>'typ nieruchomości','max_beach_m'=>'maks. odległość do plaży'],
        'sv'=>['city'=>'område','max_price'=>'maxpris','min_bedrooms'=>'minst sovrum','min_area_m2'=>'minsta yta','pool'=>'pool','type'=>'bostadstyp','max_beach_m'=>'max. strandavstånd'],
        'ru'=>['city'=>'район','max_price'=>'максимальная цена','min_bedrooms'=>'минимум спален','min_area_m2'=>'мин. площадь','pool'=>'бассейн','type'=>'тип жилья','max_beach_m'=>'макс. расстояние до пляжа'],
      ];
      $yes=['nb'=>'ja','en'=>'yes','es'=>'sí','de'=>'ja','da'=>'ja','fi'=>'kyllä','fr'=>'oui','nl'=>'ja','pl'=>'tak','sv'=>'ja','ru'=>'да'];
      $no=['nb'=>'nei','en'=>'no','es'=>'no','de'=>'nein','da'=>'nej','fi'=>'ei','fr'=>'non','nl'=>'nee','pl'=>'nie','sv'=>'nej','ru'=>'нет'];
      $parts=[];foreach($criteria as $key=>$value) {
        if(!isset(($labels[$lang]??$labels['en'])[$key]))continue;
        if($key==='pool')$value=$value?($yes[$lang]??'yes'):($no[$lang]??'no');
        elseif($key==='max_price')$value=number_format((float)$value,0,' ',' ').' €';
        elseif($key==='min_area_m2')$value=$value.' m²';
        elseif($key==='max_beach_m')$value=$value.' m';
        $parts[]=($labels[$lang]??$labels['en'])[$key].': '.$value;
      }
      return $dict['summary_intro'].' '.implode('; ',$parts).'. '.$dict['summary_end'];
    }
}
