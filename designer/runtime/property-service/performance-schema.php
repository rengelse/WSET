<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/core.php';
// Physical extension 1 of the immutable logical R1 schema. Additive; R1–R4 tables and bindings stay valid.
const PERFORMANCE_SCHEMA_REVISION=1;
const PERFORMANCE_COLUMNS=['ps_search_town'=>'town','ps_search_type'=>'type','ps_search_province'=>'province'];
const PERFORMANCE_INDEXES=[
    'ix_ps041_town'=>['category','ps_search_town','price','property_id'],
    'ix_ps041_type'=>['category','ps_search_type','property_id'],
    'ix_ps041_price'=>['category','ps_price_null','price','property_id'],
    'ix_ps041_reference'=>['category','reference','property_id'],
    'ix_ps041_updated'=>['category','updated_at','property_id'],
];
function performanceExpression(string $field,string $alias=''): string {
    if(!in_array($field,PERFORMANCE_COLUMNS,true))throw new Failure('PERFORMANCE_SCHEMA','Ukjent søkefelt.');
    return "NULLIF(JSON_UNQUOTE(JSON_EXTRACT(".($alias===''?'':$alias.'.')."fields_json,'$.listing.$field')),'null')";
}
function performanceCollation(\PDO $db): string {
    // The JSON_UNQUOTE collation varies between MariaDB releases. Match the legacy expression.
    $v=$db->query('SELECT COLLATION('.performanceExpression('town').') FROM ps_properties LIMIT 1')->fetchColumn();
    if($v===false)$v=$db->query("SELECT COLLATION(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(_utf8mb4'{}' COLLATE utf8mb4_bin,'$.listing.town')),'null'))")->fetchColumn();
    if(!is_string($v)||!preg_match('/\Autf8mb4_[a-z0-9_]+\z/D',$v))throw new Failure('PERFORMANCE_COLLATION','Uventet JSON-kollasjon; migrering stoppet.');
    return $v;
}
function performanceInventory(\PDO $db): array {
    $columns=[];foreach($db->query("SELECT COLUMN_NAME,DATA_TYPE,COLLATION_NAME,EXTRA,GENERATION_EXPRESSION FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ps_properties'")->fetchAll(\PDO::FETCH_ASSOC) as $r){if(isset(PERFORMANCE_COLUMNS[$r['COLUMN_NAME']])||$r['COLUMN_NAME']==='ps_price_null')$columns[$r['COLUMN_NAME']]=$r;}
    $indexes=[];foreach($db->query("SELECT INDEX_NAME,COLUMN_NAME,SUB_PART,NON_UNIQUE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ps_properties' ORDER BY INDEX_NAME,SEQ_IN_INDEX")->fetchAll(\PDO::FETCH_ASSOC) as $r){if(isset(PERFORMANCE_INDEXES[$r['INDEX_NAME']]))$indexes[$r['INDEX_NAME']][]=$r;}
    return [$columns,$indexes];
}
function performanceDdl(string $collation): string {
    if(!preg_match('/\Autf8mb4_[a-z0-9_]+\z/D',$collation))throw new Failure('PERFORMANCE_COLLATION','Ugyldig kollasjon.');
    $clauses=[];foreach(PERFORMANCE_COLUMNS as $column=>$field)$clauses[]="ADD COLUMN $column LONGTEXT CHARACTER SET utf8mb4 COLLATE $collation GENERATED ALWAYS AS (".performanceExpression($field).') PERSISTENT';
    $clauses[]='ADD COLUMN ps_price_null TINYINT UNSIGNED GENERATED ALWAYS AS (price IS NULL) PERSISTENT';
    foreach(PERFORMANCE_INDEXES as $name=>$columns){$keys=array_map(fn($col)=>isset(PERFORMANCE_COLUMNS[$col])?$col.'(191)':$col,$columns);$clauses[]='ADD INDEX '.$name.' ('.implode(',',$keys).')';}
    return 'ALTER TABLE ps_properties '.implode(', ',$clauses);
}
function performanceNormalizeExpression(string $expression): string {
    // MariaDB may insert charset introducers and quote identifiers in INFORMATION_SCHEMA.
    $expression=strtolower(str_replace('`','',$expression));
    $expression=preg_replace("/_[a-z0-9]+(?=')/",'',$expression);
    return preg_replace('/\s+/','',$expression);
}
function performanceVerify(\PDO $db,bool $checkData=false): array {
    [$cols,$idx]=performanceInventory($db);$collation=performanceCollation($db);
    foreach([...array_keys(PERFORMANCE_COLUMNS),'ps_price_null'] as $name){$r=$cols[$name]??null;if(!$r||!preg_match('/(?:STORED|PERSISTENT) GENERATED/i',$r['EXTRA'])||$r['DATA_TYPE']!==($name==='ps_price_null'?'tinyint':'longtext')||($name!=='ps_price_null'&&$r['COLLATION_NAME']!==$collation))throw new Failure('PERFORMANCE_SCHEMA','Mangler eller avvikende generert kolonne: '.$name,503);
        $expected=$name==='ps_price_null'?'price IS NULL':performanceExpression(PERFORMANCE_COLUMNS[$name]);$actual=performanceNormalizeExpression((string)$r['GENERATION_EXPRESSION']);$expected=performanceNormalizeExpression($expected);
        if($actual!==$expected&&$actual!=='('.$expected.')')throw new Failure('PERFORMANCE_SCHEMA','Avvikende genereringsuttrykk: '.$name,503);
    }
    foreach(PERFORMANCE_INDEXES as $name=>$expected){$rows=$idx[$name]??[];if(array_column($rows,'COLUMN_NAME')!==$expected)throw new Failure('PERFORMANCE_SCHEMA','Mangler eller avvikende indeks: '.$name,503);foreach($rows as $r)if((int)$r['NON_UNIQUE']!==1||(isset(PERFORMANCE_COLUMNS[$r['COLUMN_NAME']])?(int)$r['SUB_PART']!==191:$r['SUB_PART']!==null))throw new Failure('PERFORMANCE_SCHEMA','Avvikende indeksdefinisjon: '.$name,503);}
    if($checkData){$bad=[];foreach(PERFORMANCE_COLUMNS as $name=>$field)$bad[]='NOT (BINARY '.$name.' <=> BINARY '.performanceExpression($field).')';$bad[]='NOT (ps_price_null <=> (price IS NULL))';if((int)$db->query('SELECT COUNT(*) FROM ps_properties WHERE '.implode(' OR ',$bad))->fetchColumn()!==0)throw new Failure('PERFORMANCE_PROJECTION','Søkefelt avviker fra opprinnelige data.',503);}
    return ['performance_schema_revision'=>PERFORMANCE_SCHEMA_REVISION,'columns'=>array_keys($cols),'indexes'=>array_keys($idx),'collation'=>$collation,'data_checked'=>$checkData];
}
function performanceMigrate(\PDO $db,array $c): array {
    verifySchema($db,$c);[$cols,$idx]=performanceInventory($db);
    if(!$cols&&!$idx){$db->exec('SET SESSION lock_wait_timeout=10');$db->exec(performanceDdl(performanceCollation($db)));}
    // A partial / foreign extension must never be silently overwritten.
    return performanceVerify($db,true);
}
