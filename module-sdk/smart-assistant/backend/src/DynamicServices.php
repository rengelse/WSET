<?php
declare(strict_types=1);
namespace WSET;
/** Match published service titles, not project-specific identifiers. The vocabulary is
 * only a retrieval aid: no service, price or capability is authored here. */
final class DynamicServices {
 private const TOPICS=[
 'maintenance'=>'vedlikehold|tilsyn|reparasjon|maintenance|repair|mantenimiento|reparaci|wartung|instandhaltung|vedligehold|huolto|korja|entretien|onderhoud|konserwac|napraw|обслужив|ремонт|underhåll',
 'renovation'=>'oppussing|renover|interiør|interior|renovat|refurbish|reform|umbau|sanier|innenausbau|sisustus|remont|rénovation|verbouw|реконструк|интерьер',
 'rental'=>'utleie|eiendomsdrift|rental|letting|rentals|alquiler|vermietung|udlejning|vuokra|location et gestion|verhuur|wynajem|аренд|uthyrning',
 'preparation'=>'klargjør|prepar|vorbereit|valmistel|voorbereid|przygotow|подготов|förbered',
 'aircon'=>'air[ -]?condition|klimaanlegg|klimaanlag|klimaanlagen|aire acondicionado|climatis|klimatyzac|ilmastointi|кондиционирован|luftkonditionering',
 'pool_service'=>'basseng|pool|piscin[ae]|schwimm(?:bad|becken)|uima.allas|zwembad|basen|бассейн',
 'electrical'=>'elektrisk|elektro|electric|eléctric|elektro|sähkö|électri|elektr|электр|eltjänst'];
 private const REQUEST='(?:kan|tilbyr|hjelper|utfører|ordner|gjør|har)\s+dere|(?:can|do|could)\s+you|(?:pueden|podéis|ofrecen)|können sie|bieten sie|kan i|kan ni|voitteko|tarjoatteko|pouvez.vous|proposez.vous|kunnen jullie|bieden jullie|czy (?:możecie|oferujecie)|можете ли|предлагаете ли|tjeneste|service|servicio|dienstleistung|ydelse|palvelu|prestation|dienst|usług|услуг';
 private const GENERIC=['tjeneste','tjenester','service','services','servicio','servicios','dienstleistungen','ydelser','palvelut','prestations','diensten','usługi','услуги','bolig','boligen','eiendom','property','home','house','hjelp','help','praktisk','arbeid','work','områder','areas','tilbyr','dere','kan','you','offer','and','the','with','for','what','how','hva','med','inkludert','pris','price','reparasjon','repair','repairs','maintenance','vedlikehold'];
 private static function normal(string $s):string{return trim(preg_replace('~[^\pL\pN]+~u',' ',mb_strtolower_compat($s))??'');}
 public static function request(string $message):bool{return (bool)preg_match('~'.self::REQUEST.'~iu',$message);}
 public static function concepts(string $message,array $base):array {
  foreach(['aircon','pool_service','electrical'] as $topic){
   if(!preg_match('~'.self::TOPICS[$topic].'~iu',$message))continue;
   // A pool is also a listing amenity; require service framing, not a bare property filter.
   if($topic==='pool_service'&&!self::request($message)&&!preg_match('~bassengservice|bassengoppfølging|pool care|pool service~iu',$message))continue;
   $base[]=$topic;
  }
  if(preg_match('~\breparasjon av\s+(?!bolig|hus|leilighet|eiendom|kjøkken|bad|gulv|terrasse|basseng|klima|elektr|dør|vindu)\pL+~iu',$message))$base=array_values(array_diff($base,['maintenance']));
  return array_values(array_unique($base));
 }
 public static function topicMatches(array $service,string $message,string $topic):bool {
  $title=(string)($service['name']??'');$desc=(string)($service['description']??'');
  // Owner-care requests are more specific than general repair/maintenance. Prefer
  // explicitly authored care evidence, including services with a different title.
  if($topic==='maintenance'&&preg_match('~pass(?:e|er) på|look after|take care of|cuidar de|betreuen|aufpassen|surveiller|ta hand om|passe på~iu',$message)&&!preg_match('~repar|vedlikehold|repair|maintenance|wartung~iu',$message)){
   return (bool)preg_match('~tilsyn|eiendomstilsyn|property care|look after|inspection|supervisi|vigilancia|betreuung|aufsicht|opsyn|valvonta|surveillance|toezicht|nadzór|присмотр|tillsyn~iu',$title.' '.$desc);
  }
  return isset(self::TOPICS[$topic])&&(bool)preg_match('~'.self::TOPICS[$topic].'~iu',$title);
 }
 public static function matches(array $service,string $message,array $concepts):bool {
  $title=(string)($service['name']??'');if($title==='')return false;
  foreach($concepts as $topic)if(self::topicMatches($service,$message,$topic))return true;
  // Exact meaningful title words support newly authored services, including arbitrary IDs.
  // Require explicit service framing for partial matches; never use description words alone.
  if(!self::request($message))return false;
  $words=explode(' ',self::normal($title));$query=' '.self::normal($message).' ';
  foreach($words as $word)if(mb_strlen_compat($word)>=4&&!in_array($word,self::GENERIC,true)&&str_contains($query,' '.$word.' '))return true;
  return false;
 }
 public static function overview(string $message):bool {
  return (bool)preg_match('~^(?:[¿¡])?(?:what services do you (?:offer|provide)|what do you offer|which services do you offer|qué servicios (?:ofrecen|ofrecéis)|welche dienstleistungen bieten sie an|hvilke ydelser tilbyder i|mitä palveluja tarjoatte|quels services proposez.vous|welke diensten bieden jullie aan|jakie usługi oferujecie|vilka tjänster erbjuder ni|какие услуги вы предлагаете)[?.! ]*$~iu',trim($message));
 }
}
