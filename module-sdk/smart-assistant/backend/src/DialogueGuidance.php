<?php
declare(strict_types=1);
namespace WSET;
/** Deliberately asks for a measurable constraint rather than guessing an amount or floor area. */
final class DialogueGuidance {
    public static function question(string $message,array $analysis,array $context):?string {
        if($analysis['has_filter'] || !in_array((string)($context['last_intent']??''),['properties','clarify','recommend','detail'],true)) return null;
        if(preg_match('~(?:rimeligere|billigere|lavere pris|mindre dyrt|cheaper|less expensive|más barato|moins cher|günstiger|goedkoper|tańsz|дешевле|billigare|halvempi|billigere)~iu',$message)) return 'price';
        if(preg_match('~(?:større bolig|mer plass|romsligere|bigger home|more space|larger property|más grande|plus grand|größere wohnung|większ|просторнее|больше места)~iu',$message)) return 'area';
        return null;
    }
    public static function reply(string $kind,string $locale):string {
        $copy=[
          'nb'=>['price'=>'Selvfølgelig. Hva ønsker du å sette som ny makspris i euro? Jeg beholder de andre boligønskene dine.','area'=>'Vi kan se etter noe romsligere. Har du et minimumsareal i m² i tankene? Jeg beholder de andre boligønskene dine.'],
          'en'=>['price'=>'Certainly. What new maximum price in euros should I use? I will keep your other preferences.','area'=>'We can look for something larger. What minimum floor area in m² would you prefer? I will keep your other preferences.'],
          'es'=>['price'=>'Claro. ¿Cuál sería tu nuevo precio máximo en euros? Mantendré los demás criterios.','area'=>'Podemos buscar algo más amplio. ¿Qué superficie mínima en m² prefieres? Mantendré los demás criterios.'],
          'de'=>['price'=>'Gern. Welches neue Preislimit in Euro soll ich verwenden? Die übrigen Wünsche bleiben erhalten.','area'=>'Gern. Welche Mindestfläche in m² wünschen Sie? Die übrigen Kriterien bleiben erhalten.'],
          'da'=>['price'=>'Selvfølgelig. Hvad skal den nye maksimumpris i euro være? De øvrige ønsker bevares.','area'=>'Vi kan se efter noget større. Hvad er dit ønskede minimumsareal i m²?'],
          'fi'=>['price'=>'Toki. Mikä olisi uusi enimmäishinta euroissa? Muut hakuehdot säilyvät.','area'=>'Voimme etsiä tilavampaa asuntoa. Mikä olisi vähimmäispinta-ala neliömetreinä?'],
          'fr'=>['price'=>'Bien sûr. Quel nouveau prix maximum en euros souhaitez-vous ? Je conserve les autres critères.','area'=>'Nous pouvons chercher plus grand. Quelle surface minimale en m² souhaitez-vous ?'],
          'nl'=>['price'=>'Natuurlijk. Wat wordt de nieuwe maximumprijs in euro? De overige voorkeuren blijven behouden.','area'=>'We kunnen iets groters zoeken. Welke minimale oppervlakte in m² wenst u?'],
          'pl'=>['price'=>'Oczywiście. Jaka ma być nowa maksymalna cena w euro? Pozostałe kryteria pozostaną bez zmian.','area'=>'Możemy poszukać czegoś większego. Jaka minimalna powierzchnia w m² Cię interesuje?'],
          'sv'=>['price'=>'Absolut. Vilket nytt maxpris i euro vill du använda? Jag behåller övriga önskemål.','area'=>'Vi kan leta efter något större. Vilken minsta boyta i m² önskar du?'],
          'ru'=>['price'=>'Конечно. Какую новую максимальную цену в евро вы хотите указать? Остальные требования сохранятся.','area'=>'Можно поискать жильё просторнее. Какая минимальная площадь в м² вам нужна?'],
        ];
        return $copy[Locale::base($locale)][$kind]??$copy['en'][$kind];
    }
}
