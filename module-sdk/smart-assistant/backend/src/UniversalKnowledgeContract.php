<?php
declare(strict_types=1);
namespace WSET;
/** Strict, normalized projection of approved public records. No private or demo data in this format. */
final class UniversalKnowledgeContract {
    public const SCHEMA='wset-assistant-knowledge-v1';
    public const KINDS=['page','service','person','faq','contact','catalogue_item'];
    public static function id(mixed $id):bool {return is_string($id)&&preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D',$id)===1;}
    public static function path(mixed $path):bool {
        // Deliberately conservative ASCII local paths; no fragments, credentials, percent escapes or redirects.
        if(!is_string($path)||strlen($path)>300||!preg_match('~^/(?!/)[A-Za-z0-9_./-]*(?:\?[A-Za-z0-9_=-]+(?:&[A-Za-z0-9_=-]+)*)?$~D',$path))return false;
        $base=explode('?',$path,2)[0];return !str_contains($base,'//')&&!preg_match('~(?:^|/)\.{1,2}(?:/|$)~',$base);
    }
    private static function plain(mixed $v,int $max,bool $required=false): string {
        if(!is_string($v)||strlen($v)>$max||preg_match('//u',$v)!==1||preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/',$v)||($required&&trim($v)===''))throw new \InvalidArgumentException('Invalid knowledge text');
        return $v;
    }
    public static function validate(array $snapshot,string $projectId):array {
        if(!UniversalAssistantContract::identifier($projectId)||($snapshot['schema']??null)!==self::SCHEMA||($snapshot['projectId']??null)!==$projectId)throw new \InvalidArgumentException('Knowledge project/schema mismatch');
        $rows=$snapshot['records']??null;
        if(!is_array($rows)||!array_is_list($rows)||count($rows)>10000)throw new \InvalidArgumentException('Invalid records');
        $out=[];$seen=[];
        foreach($rows as $row){
            if(!is_array($row)||!self::id($row['id']??null)||!in_array($row['kind']??null,self::KINDS,true)||!in_array($row['locale']??null,DialogueLanguage::CODES,true))throw new \InvalidArgumentException('Invalid knowledge record');
            if(($row['published']??null)!==true||!WebsiteKnowledgeState::safeRecord($row)||($row['publication_status']??'published')!=='published'||($row['isSample']??false)!==false)throw new \InvalidArgumentException('Unpublished or sample record');
            $key=$row['locale'].'/'.$row['id'];if(isset($seen[$key]))throw new \InvalidArgumentException('Duplicate knowledge record');$seen[$key]=true;
            $url=$row['url']??null;if(!self::path($url))throw new \InvalidArgumentException('Unsafe knowledge URL');
            $record=['id'=>$row['id'],'kind'=>$row['kind'],'locale'=>$row['locale'],'published'=>true,'title'=>self::plain($row['title']??null,300,true),'text'=>self::plain($row['text']??'',12000),'url'=>$url];
            if(array_key_exists('aliases',$row)){
                if(!is_array($row['aliases'])||!array_is_list($row['aliases'])||count($row['aliases'])>20)throw new \InvalidArgumentException('Invalid knowledge aliases');
                $aliases=[];foreach($row['aliases'] as $alias){$alias=self::plain($alias,120,true);if(!in_array($alias,$aliases,true))$aliases[]=$alias;}$record['aliases']=$aliases;
            }
            $out[]=$record;
        }
        return ['schema'=>self::SCHEMA,'projectId'=>$projectId,'records'=>$out];
    }
}
