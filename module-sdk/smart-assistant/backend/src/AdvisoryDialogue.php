<?php
declare(strict_types=1);
namespace WSET;
/** Scoped advisory dialogue: transparent options, never claims unsupported local knowledge. */
final class AdvisoryDialogue {
  public static function match(string $message,array $context,array $knowledge,string $locale):?array {
    $lang=Locale::base($locale);
    if(preg_match('~(?:hva kan dere hjelpe med|hva tilbyr dere|hva gjør dere|hvilke tjenester|what can you help with|what do you offer|what services|en qué podéis ayudar|qué servicios ofrec|was bieten sie an|welche dienstleistungen|w czym możecie pomóc|jakie usługi|чем вы можете помочь|какие услуги|hvad kan i hjælpe med|vilka tjänster|mitä palveluita|quels services|welke diensten)~iu',$message)) {
      $context['last_intent']='services'; $context['knowledge_focus']=['kind'=>'services'];
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['intent'=>'services','items'=>(array)($knowledge['services']??[]),'context'=>$context,'answer'=>Locale::phrase($locale,'services')];
    }
    if(preg_match('~(?:hva bør vi prioritere|hva er viktigst|hjelp oss å velge|hvordan velge bolig|what should we prioritize|what matters most|help us choose|how to choose a property|qué deberíamos priorizar|qué es lo más importante|was sollten wir priorisieren|co jest najważniejsze|что важнее|что нам выбрать|vad ska vi prioritera|qu.est.ce qui compte le plus|wat is het belangrijkste)~iu',$message)) {
      $preferences=(array)($context['preferences']??[]);
      $criteria=(array)($context['criteria']??[]);
      $parts=[];
      $texts=[
        'nb'=>['intro'=>'Jeg kan hjelpe dere å vurdere valgene.','budget'=>'Vi kan starte med maksimalpris og se hvilke boliger som faktisk finnes innenfor den.','beach'=>'Du har nevnt nærhet til sjøen; vi kan sammenligne oppgitt strandavstand.','space'=>'Vi kan sammenligne registrert boligareal og antall soverom.','unknown'=>'Ro og tilgjengelige tjenester om vinteren må undersøkes særskilt; boligannonsene våre bekrefter ikke dette.','end'=>'Hva er viktigst for dere akkurat nå: pris, plass eller strandavstand?'],
        'en'=>['intro'=>'I can help you weigh the options.','budget'=>'We can start with a maximum price and check the actual listings.','beach'=>'You mentioned the beach; we can compare recorded beach distances.','space'=>'We can compare listed floor area and bedrooms.','unknown'=>'Noise and winter services require separate verification; the listings do not establish these.','end'=>'Which matters most right now: price, space or distance to the beach?'],
        'es'=>['intro'=>'Puedo ayudarte a valorar las opciones.','budget'=>'Podemos empezar por el presupuesto máximo y revisar los anuncios disponibles.','beach'=>'Has mencionado la playa; podemos comparar las distancias registradas.','space'=>'Podemos comparar superficies y dormitorios publicados.','unknown'=>'La tranquilidad y los servicios en invierno necesitan verificación adicional.','end'=>'¿Qué es más importante: precio, espacio o cercanía a la playa?'],
        'de'=>['intro'=>'Ich helfe Ihnen, die Optionen abzuwägen.','budget'=>'Wir können mit dem Höchstpreis beginnen und die vorhandenen Angebote prüfen.','beach'=>'Wir können die angegebenen Entfernungen zum Strand vergleichen.','space'=>'Wir können Fläche und Schlafzimmer vergleichen.','unknown'=>'Ruhe und Angebote im Winter müssen separat geprüft werden.','end'=>'Was ist wichtiger: Preis, Platz oder Strandnähe?'],
        'da'=>['intro'=>'Jeg kan hjælpe med at afveje mulighederne.','budget'=>'Vi kan begynde med maksimalprisen og undersøge udbuddet.','beach'=>'Vi kan sammenligne de oplyste afstande til stranden.','space'=>'Vi kan sammenligne areal og soveværelser.','unknown'=>'Ro og vintertilbud kræver særskilt bekræftelse.','end'=>'Hvad betyder mest: pris, plads eller strandafstand?'],
        'fi'=>['intro'=>'Voin auttaa vaihtoehtojen arvioinnissa.','budget'=>'Voimme aloittaa enimmäishinnasta ja tarkistaa tarjonnan.','beach'=>'Voimme vertailla ilmoitettuja etäisyyksiä rannalle.','space'=>'Voimme vertailla pinta-aloja ja makuuhuoneita.','unknown'=>'Rauhallisuus ja talvipalvelut on varmistettava erikseen.','end'=>'Mikä on tärkeintä: hinta, tila vai rannan läheisyys?'],
        'fr'=>['intro'=>'Je peux vous aider à comparer vos priorités.','budget'=>'Commençons par le budget maximum et les annonces disponibles.','beach'=>'Comparons les distances à la plage indiquées.','space'=>'Comparons surfaces et chambres annoncées.','unknown'=>'Le calme et les services hivernaux demandent une vérification distincte.','end'=>'Le plus important : prix, espace ou plage ?'],
        'nl'=>['intro'=>'Ik kan helpen bij het afwegen van de opties.','budget'=>'We kunnen met de maximale prijs beginnen en het aanbod bekijken.','beach'=>'We kunnen de opgegeven strandafstanden vergelijken.','space'=>'We kunnen oppervlakte en slaapkamers vergelijken.','unknown'=>'Rust en voorzieningen in de winter vereisen aparte controle.','end'=>'Wat telt het meest: prijs, ruimte of strandafstand?'],
        'pl'=>['intro'=>'Pomogę rozważyć dostępne opcje.','budget'=>'Możemy zacząć od maksymalnej ceny i sprawdzić oferty.','beach'=>'Możemy porównać podane odległości od plaży.','space'=>'Możemy porównać metraż i liczbę sypialni.','unknown'=>'Cisza i usługi zimą wymagają osobnego potwierdzenia.','end'=>'Co jest najważniejsze: cena, przestrzeń czy plaża?'],
        'sv'=>['intro'=>'Jag hjälper gärna till att väga alternativen.','budget'=>'Vi kan börja med maxpriset och se vilka objekt som finns.','beach'=>'Vi kan jämföra angivet avstånd till stranden.','space'=>'Vi kan jämföra bostadsyta och sovrum.','unknown'=>'Lugn miljö och vinterservice behöver kontrolleras separat.','end'=>'Vad är viktigast: pris, utrymme eller stranden?'],
        'ru'=>['intro'=>'Я помогу сопоставить варианты.','budget'=>'Начнём с максимальной цены и посмотрим реальные предложения.','beach'=>'Можно сравнить указанное расстояние до пляжа.','space'=>'Можно сравнить площадь и число спален.','unknown'=>'Тишину и работу служб зимой нужно подтверждать отдельно.','end'=>'Что важнее: цена, площадь или близость пляжа?']
      ];
      $t=$texts[$lang]??$texts['en'];$parts[]=$t['intro'];
      if(isset($criteria['max_price'])) $parts[]=$t['budget'];
      if(!empty($preferences['near_beach']) || isset($criteria['max_beach_m'])) $parts[]=$t['beach'];
      if(!empty($preferences['space']) || isset($criteria['min_bedrooms']) || isset($criteria['min_area_m2'])) $parts[]=$t['space'];
      if(!empty($preferences['quiet']) || !empty($preferences['year_round'])) $parts[]=$t['unknown'];
      $parts[]=$t['end'];
      $context['last_intent']='advice';$context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['intent'=>'advice','items'=>[],'context'=>$context,'answer'=>implode(' ',$parts)];
    }
    return null;
  }
}
