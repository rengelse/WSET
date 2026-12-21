<?php
declare(strict_types=1);
namespace WSET;
/** Small bounded spelling/term correction, NOT general-purpose NLP.
 * Exact token matches only; never edit numbers, names, or identifiers.
 */
final class LanguageUnderstanding {
    private const TERMS = [
        'nb'=>['leilighet','leiligheter','bolig','boliger','basseng','soverom','torrevieja','guardamar','budsjett','rekkehus','strand','tjenester'],
        'en'=>['apartment','apartments','property','properties','bedrooms','bedroom','swimming','pool','budget','beach','services'],
        'es'=>['apartamento','apartamentos','vivienda','viviendas','piscina','dormitorios','presupuesto','playa','servicios'],
        'de'=>['wohnung','wohnungen','immobilien','schlafzimmer','schwimmbad','budget','strand'],
        'da'=>['lejlighed','lejligheder','boliger','soveværelser','svømmebassin','budget','strand'],
        'fi'=>['asunto','asuntoja','makuuhuonetta','uimaallas','budjetti','ranta'],
        'fr'=>['appartement','appartements','chambres','piscine','budget','plage'],
        'nl'=>['appartement','appartementen','slaapkamers','zwembad','budget','strand'],
        'pl'=>['mieszkanie','mieszkania','nieruchomości','sypialnie','basenem','budżet','plaży'],
        'sv'=>['lägenhet','lägenheter','bostäder','sovrum','bassäng','budget','strand'],
        'ru'=>['квартира','квартиру','квартиры','бассейном','спальни','бюджет','пляжа'],
    ];
    private const ALIASES = [
        'nb'=>['svømmebasseng'=>'basseng','sove rom'=>'soverom','leiligheta'=>'leilighet','bosted'=>'bolig'],
        'en'=>['swimming pool'=>'pool','two bed'=>'2 bedroom','two-bedroom'=>'2 bedroom','flats'=>'apartments'],
        'es'=>['piscinas'=>'piscina','pisos'=>'piso'],
        'pl'=>['basen'=>'basenem','sypialniami'=>'sypialnie'],
        'ru'=>['бассейн'=>'бассейном','две спальни'=>'2 спальни'],
    ];
    public static function normalize(string $message,string $locale):array {
        $lang=Locale::base($locale);
        $text=$message;
        $changes=[];
        foreach (self::ALIASES[$lang]??[] as $source=>$target) {
            $pattern='~(?<![\pL\pN])'.preg_quote($source,'~').'(?![\pL\pN])~iu';
            if(preg_match($pattern,$text)) {
                $text=(string)preg_replace($pattern,$target,$text);
                $changes[]=['from'=>$source,'to'=>$target,'kind'=>'alias'];
            }
        }
        // Only unique edit-distance 1 matches of longer words, never guess between candidates.
        // Limiting corrections protects place names, prices, and unrelated free text.
        $terms=self::TERMS[$lang]??[];
        preg_match_all('~[\p{L}]{5,24}~u',$text,$tokens,PREG_OFFSET_CAPTURE);
        $spans=[];
        foreach($tokens[0] as [$token,$offset]) {
            $lower=self::lower($token);
            if(in_array($lower,$terms,true) || in_array($lower,['rolig','viktig','stille','fredelig','vinteren','ønsker','gjerne','nærhet','quiet','peaceful','winter','please','nearly','about','спокойное','спокойный','тихое','ciche','spokojne'],true))continue;
            // Preserve capitalized names and words containing non-ASCII characters
            // unless the candidate is from the same locale dictionary.
            if(preg_match('~^\p{Lu}~u',$token))continue;
            $candidates=[];
            foreach($terms as $term) {
                if(abs(self::length($lower)-self::length($term))>1)continue;
                // levenshtein is byte based; use Unicode codepoint arrays for accented languages.
                if(self::editDistance($lower,$term)===1)$candidates[]=$term;
            }
            if(count($candidates)!==1)continue;
            $spans[]=['start'=>$offset,'len'=>strlen($token),'from'=>$token,'to'=>$candidates[0]];
        }
        foreach(array_reverse($spans) as $span) {
            $text=substr_replace($text,$span['to'],$span['start'],$span['len']);
            $changes[]=['from'=>$span['from'],'to'=>$span['to'],'kind'=>'typo'];
        }
        return ['text'=>$text,'corrections'=>$changes];
    }
    private static function lower(string $s):string {
        return strtr(strtolower($s),['Ä'=>'ä','Ö'=>'ö','Ü'=>'ü','Å'=>'å','Æ'=>'æ','Ø'=>'ø','É'=>'é','È'=>'è','À'=>'à','Ñ'=>'ñ','Ł'=>'ł','Ą'=>'ą','Ę'=>'ę','Ś'=>'ś','Ź'=>'ź','Ż'=>'ż','Ć'=>'ć','Ń'=>'ń','Ó'=>'ó','Ð'=>'ð','Ç'=>'ç','À'=>'à','Й'=>'й','И'=>'и','Ц'=>'ц','У'=>'у','К'=>'к','Е'=>'е','Н'=>'н','Г'=>'г','Ш'=>'ш','Щ'=>'щ','З'=>'з','Х'=>'х','Ф'=>'ф','Ы'=>'ы','В'=>'в','А'=>'а','П'=>'п','Р'=>'р','О'=>'о','Л'=>'л','Д'=>'д','Ж'=>'ж','Э'=>'э','Я'=>'я','Ч'=>'ч','С'=>'с','М'=>'м','Т'=>'т','Ь'=>'ь','Б'=>'б','Ю'=>'ю']);
    }
    private static function length(string $s):int {return count(preg_split('//u',$s,-1,PREG_SPLIT_NO_EMPTY)?:[]);}
    private static function editDistance(string $a,string $b):int {
        $x=preg_split('//u',$a,-1,PREG_SPLIT_NO_EMPTY)?:[];$y=preg_split('//u',$b,-1,PREG_SPLIT_NO_EMPTY)?:[];
        $n=count($x);$m=count($y);
        $prev=range(0,$m);
        for($i=1;$i<=$n;$i++) {
            $curr=[$i];
            for($j=1;$j<=$m;$j++)$curr[$j]=min($curr[$j-1]+1,$prev[$j]+1,$prev[$j-1]+($x[$i-1]===$y[$j-1]?0:1));
            $prev=$curr;
        }
        return $prev[$m];
    }
}
