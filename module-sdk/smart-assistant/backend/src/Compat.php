<?php
declare(strict_types=1);
namespace WSET;
/** Unicode lowercase without requiring mbstring on shared PHP hosting. */
function mb_strtolower_compat(string $s):string {
  if(function_exists('mb_strtolower')) return mb_strtolower($s,'UTF-8');
  return strtr(strtolower($s), [
    'Ä'=>'ä','Ö'=>'ö','Ü'=>'ü','Å'=>'å','Æ'=>'æ','Ø'=>'ø','É'=>'é','È'=>'è','Ç'=>'ç','Ñ'=>'ñ',
    'А'=>'а','Б'=>'б','В'=>'в','Г'=>'г','Д'=>'д','Е'=>'е','Ё'=>'ё','Ж'=>'ж','З'=>'з','И'=>'и','Й'=>'й','К'=>'к','Л'=>'л','М'=>'м','Н'=>'н','О'=>'о','П'=>'п','Р'=>'р','С'=>'с','Т'=>'т','У'=>'у','Ф'=>'ф','Х'=>'х','Ц'=>'ц','Ч'=>'ч','Ш'=>'ш','Щ'=>'щ','Ъ'=>'ъ','Ы'=>'ы','Ь'=>'ь','Э'=>'э','Ю'=>'ю','Я'=>'я',
    'Ą'=>'ą','Ć'=>'ć','Ę'=>'ę','Ł'=>'ł','Ń'=>'ń','Ś'=>'ś','Ź'=>'ź','Ż'=>'ż'
  ]);
}

/** Character helpers compatible with shared hosts that lack mbstring. */
function mb_strlen_compat(string $s):int {return function_exists('mb_strlen')?mb_strlen($s,'UTF-8'):(preg_match_all('/./us',$s)?:0);}
function mb_substr_compat(string $s,int $start,int $limit):string {
  if(function_exists('mb_substr'))return mb_substr($s,$start,$limit,'UTF-8');
  preg_match_all('/./us',$s,$m);return implode('',array_slice($m[0],$start,$limit));
}
