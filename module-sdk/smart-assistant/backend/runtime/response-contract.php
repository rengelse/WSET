<?php
declare(strict_types=1);
namespace WSET;
/** Convert private assistant data into the exact WSET v1 chat widget protocol. */
final class ResponseContract {
    private static function safeText(string $text,int $max):string {
        return function_exists('mb_strcut') ? mb_strcut($text,0,$max,'UTF-8') : substr($text,0,$max);
    }
    private static function path(mixed $path):string {
        if (!is_string($path) || strlen($path) > 300 || str_contains($path, '..') || str_contains(rawurldecode($path),'..') || preg_match('~%(?:25|2f|5c|00)|%(?![0-9a-f]{2})~i',$path) ||
            !preg_match('~^/[a-z]{2,3}(?:-[A-Za-z0-9]+)?/[A-Za-z0-9_./?=&%-]*$~D', $path)) return '';
        return $path;
    }
    public static function render(array $result, string $locale, string $conversationId, bool $actionsV1=false,bool $viewerV1=false,bool $mapsV1=false,bool $journeyV1=false,array $journeyPages=[]):array {
        if(is_string($result['locale']??null)&&in_array($result['locale'],Locale::SUPPORTED,true)){
            $base=Locale::base($result['locale']);$locale=$base==='nb'?'no':$base;
        }
        $properties = [];
        $positions = [];
        $propertyIntents = ['properties','detail','compare','recommend','property_advisory','journey_contact'];
        if (in_array($result['intent'] ?? '', $propertyIntents, true)) {
            foreach (array_slice((array)($result['items'] ?? []), 0, 10) as $item) {
                if (!is_array($item) || !is_string($item['title'] ?? null) || !WebsiteKnowledge::safeRecord($item) || ($item['publication_status']??'published')!=='published' || ($item['offer_type']??'sale')!=='sale') continue;
                $url=self::path($item['url']??'');
                if ($url === '') continue;
                $features = [];
                if (($item['pool'] ?? null) === true) {
                    $features[] = match ($locale) {
                        'no'=>'Basseng','es'=>'Piscina','de'=>'Pool','da'=>'Pool',
                        'fi'=>'Uima-allas','fr'=>'Piscine','nl'=>'Zwembad','pl'=>'Basen',
                        'sv'=>'Pool','ru'=>'Бассейн',default=>'Pool'
                    };
                }
                $position=array_search((string)($item['id']??''),(array)($result['context']['last_property_ids']??[]),true);
                $positions[]=$position===false?null:$position+1;
                $image=$item['image']??'';
                if(!is_string($image)||strlen($image)>300||!preg_match('~^/(?:assets|uploads)/[a-zA-Z0-9_./%-]+$~D',$image)||str_contains(rawurldecode($image),'..')||preg_match('~%(?:25|2f|5c|00)~i',$image))$image='';
                $properties[] = [
                    'title'=>self::safeText((string)$item['title'], 120),
                    'areaName'=>self::safeText((string)($item['city']??''), 120),
                    'price'=>is_numeric($item['price_eur']??null)?(float)$item['price_eur']:null,
                    'beds'=>is_numeric($item['bedrooms']??null)?(int)$item['bedrooms']:null,
                    'baths'=>is_numeric($item['bathrooms']??null)?(int)$item['bathrooms']:null,
                    'sqm'=>is_numeric($item['area_m2']??null)?(float)$item['area_m2']:null,
                    'features'=>$features, 'image'=>$image, 'url'=>$url
                ];
            }
        }
        $sources = [];
        $answer=self::safeText((string)($result['answer']??''), 12000);
        $intent=(string)($result['intent']??'');
        if (in_array($intent,['services','staff','pages'],true)) {
            $lines=[];
            foreach (array_slice((array)($result['items']??[]),0,12) as $item) {
                if (!is_array($item))continue;
                $name=self::safeText((string)($item['name']??''),160);
                if ($name==='')continue;
                $detail=self::safeText((string)($item[$intent==='staff'?'role':'description']??''),450);
                $lines[]='• '.$name.($detail!==''?' — '.$detail:'');
                if ($intent==='pages' && count($sources)<8) {
                    $page=self::path($item['url']??'');
                    if ($page!=='') {
                        $page=preg_replace('~^/[a-z]{2,3}(?=/)~','/'.$locale,$page,1)??$page;
                        $sources[]=['title'=>$name,'url'=>$page];
                    }
                }
            }
            if ($lines) $answer=self::safeText($answer."\n".implode("\n",$lines),12000);
            else $answer=match($locale) {
                'no'=>'Jeg har ingen bekreftede, publiserte opplysninger om dette ennå.',
                'en'=>'I do not have verified published information about this yet.',
                'es'=>'Todavía no tengo información publicada y verificada sobre esto.',
                'de'=>'Dazu liegen mir derzeit keine bestätigten veröffentlichten Informationen vor.',
                'da'=>'Jeg har endnu ingen bekræftede, offentliggjorte oplysninger om dette.',
                'fi'=>'Minulla ei vielä ole tästä vahvistettuja julkaistuja tietoja.',
                'fr'=>'Je ne dispose pas encore d’informations publiées et vérifiées à ce sujet.',
                'nl'=>'Ik heb hierover nog geen bevestigde gepubliceerde informatie.',
                'pl'=>'Nie mam jeszcze potwierdzonych, opublikowanych informacji na ten temat.',
                'sv'=>'Jag har ännu inga bekräftade publicerade uppgifter om detta.',
                'ru'=>'У меня пока нет подтверждённой опубликованной информации об этом.',
                default=>'I do not have verified published information about this yet.'
            };
        }
        foreach (array_slice((array)($result['sources'] ?? []), 0, 8) as $source) {
            if (!is_array($source)) continue;
            $url = self::path($source['url']??'');
            if ($url==='') continue;
            // A language switch must never point to a different site's locale by accident.
            $url=preg_replace('~^/[a-z]{2,3}(?=/)~', '/'.$locale, $url, 1) ?? $url;
            $sources[] = ['title'=>self::safeText((string)($source['title']??''), 140),'url'=>$url];
        }
        $presented=PresentationText::append($answer,$result,$positions,$locale);
        if(strlen($presented)<=12000)$answer=$presented; // Never truncate a reference list into another valid list.
        $response = [
            'schema'=>'wset-smart-assistant-v1',
            'conversation_id'=>$conversationId,
            'text'=>$answer,
            'properties'=>$properties,'sources'=>$sources
        ];
        // Capability-negotiated extension; legacy callers retain the exact five-key contract.
        if($actionsV1) $response['actions']=ActionFramework::propose($result,$properties);
        if($viewerV1) $response['property_views']=PropertyViewer::render($result,$properties,$locale,$mapsV1);
        if($mapsV1&&$viewerV1)$response['map_requested']=($result['map_requested']??false)===true;
        if($journeyV1)$response['journey']=CustomerJourney::plan($result,$properties,$journeyPages,$locale);
        return $response;
    }
}
