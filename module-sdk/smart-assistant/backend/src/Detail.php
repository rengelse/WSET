<?php
declare(strict_types=1);
namespace WSET;
final class Detail {
    public static function describe(array $item,string $locale):string {
        $lang=Locale::base($locale);
        $patterns=[
          'nb'=>'%s ligger i %s og koster %s €. Boligen har %s soverom, %s bad og %s m². %s Avstand til stranden: %s meter.',
          'en'=>'%s is in %s and costs €%s. It has %s bedrooms, %s bathrooms and %s m². %s Beach distance: %s metres.',
          'es'=>'%s está en %s y cuesta %s €. Tiene %s dormitorios, %s baños y %s m². %s Distancia a la playa: %s metros.',
          'de'=>'%s liegt in %s und kostet %s €. Die Immobilie hat %s Schlafzimmer, %s Bäder und %s m². %s Entfernung zum Strand: %s Meter.',
          'da'=>'%s ligger i %s og koster %s €. Boligen har %s soveværelser, %s badeværelser og %s m². %s Afstand til stranden: %s meter.',
          'fi'=>'%s sijaitsee alueella %s ja maksaa %s €. Asunnossa on %s makuuhuonetta, %s kylpyhuonetta ja %s m². %s Etäisyys rannalle: %s metriä.',
          'fr'=>'%s se trouve à %s et coûte %s €. Ce bien compte %s chambres, %s salles de bain et %s m². %s Distance de la plage : %s mètres.',
          'nl'=>'%s ligt in %s en kost %s €. De woning heeft %s slaapkamers, %s badkamers en %s m². %s Afstand tot het strand: %s meter.',
          'pl'=>'%s znajduje się w %s i kosztuje %s €. Ma %s sypialnie, %s łazienki i %s m². %s Odległość od plaży: %s metrów.',
          'sv'=>'%s ligger i %s och kostar %s €. Bostaden har %s sovrum, %s badrum och %s m². %s Avstånd till stranden: %s meter.',
          'ru'=>'%s находится в %s и стоит %s €. В объекте %s спален, %s ванных комнат и %s м². %s Расстояние до пляжа: %s м.',
        ];
        $poolText=['nb'=>['Med basseng.','Uten basseng.'],'en'=>['With a pool.','Without a pool.'],'es'=>['Con piscina.','Sin piscina.'],'de'=>['Mit Pool.','Ohne Pool.'],'da'=>['Med pool.','Uden pool.'],'fi'=>['Uima-allas on.','Ei uima-allasta.'],'fr'=>['Avec piscine.','Sans piscine.'],'nl'=>['Met zwembad.','Zonder zwembad.'],'pl'=>['Z basenem.','Bez basenu.'],'sv'=>['Med pool.','Utan pool.'],'ru'=>['Есть бассейн.','Без бассейна.']];
        $unknown=['nb'=>'ikke oppgitt','en'=>'not specified','es'=>'no indicado','de'=>'nicht angegeben','da'=>'ikke oplyst','fi'=>'ei ilmoitettu','fr'=>'non renseigné','nl'=>'niet vermeld','pl'=>'nie podano','sv'=>'inte angivet','ru'=>'не указано'][$lang]??'not specified';
        $poolUnknown=['nb'=>'Basseng: ikke oppgitt.','en'=>'Pool: not specified.','es'=>'Piscina: no indicada.','de'=>'Pool: nicht angegeben.','da'=>'Pool: ikke oplyst.','fi'=>'Uima-allas: ei ilmoitettu.','fr'=>'Piscine : non renseignée.','nl'=>'Zwembad: niet vermeld.','pl'=>'Basen: nie podano.','sv'=>'Pool: inte angiven.','ru'=>'Бассейн: не указано.'][$lang]??'Pool: not specified.';
        $num=static function(string $key,bool $positive=false)use($item,$unknown):string {
          $value=$item[$key]??null;
          return is_numeric($value)&&is_finite((float)$value)&&(float)$value>=0&&(!$positive||(float)$value>0)?rtrim(rtrim(number_format((float)$value,2,'.',' '),'0'),'.'):$unknown;
        };
        $pool=is_bool($item['pool']??null)?($poolText[$lang]??$poolText['en'])[$item['pool']?0:1]:$poolUnknown;
        return sprintf($patterns[$lang]??$patterns['en'],$item['title'],$item['city'],$num('price_eur',true),$num('bedrooms'),$num('bathrooms'),$num('area_m2',true),$pool,$num('distance_beach_m'));
    }
}
