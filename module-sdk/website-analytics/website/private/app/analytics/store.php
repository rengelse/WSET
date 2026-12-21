<?php
declare(strict_types=1);
namespace Wset\Analytics;
require_once __DIR__.'/storage.php';
final class Store {
    private string $backend;
    public function __construct(private \PDO $db,private array $cfg) {
        $this->backend=$db->getAttribute(\PDO::ATTR_DRIVER_NAME);
        if(!in_array($this->backend,['sqlite','mysql'],true)) reject(503,'database_configuration');
    }
    public static function connect(array $cfg,?string $directory=null): self {
        return new self(connectStorage($cfg,$directory??dirname(__DIR__,2).'/storage/analytics'),$cfg);
    }
    public function install(): void { installSchema($this->db,$this->backend); }
    private function run(string $sql,array $args): \PDOStatement { $s=$this->db->prepare($sql);$s->execute($args);return $s; }
    public function record(array $e,\DateTimeImmutable $now): bool {
        $now=$now->setTimezone(new \DateTimeZone('UTC'));
        $site=$this->cfg['siteId'];$day=$now->format('Y-m-d');$minute=$now->format('Y-m-d H:i:00');
        $this->db->beginTransaction();
        try {
            // Serialize writers for this site/minute before dedup and counters.
            $sqlite=$this->backend==='sqlite';
            $this->run($sqlite?'INSERT INTO wset_analytics_rate (site_id,minute_utc,count) VALUES (?,?,0) ON CONFLICT(site_id,minute_utc) DO NOTHING':'INSERT INTO wset_analytics_rate (site_id,minute_utc,count) VALUES (?,?,0) ON DUPLICATE KEY UPDATE count=count',[$site,$minute]);
            $n=(int)$this->run('SELECT count FROM wset_analytics_rate WHERE site_id=? AND minute_utc=?'.($sqlite?'':' FOR UPDATE'),[$site,$minute])->fetchColumn();
            if($n >= $this->cfg['eventsPerMinute']) reject(429,'rate_limit');
            if($sqlite) {
                $insert=$this->run('INSERT INTO wset_analytics_dedup (site_id,event_id,received_at) VALUES (?,?,?) ON CONFLICT(site_id,event_id) DO NOTHING',[$site,$e['id'],$now->format('Y-m-d H:i:s')]);
                if($insert->rowCount()===0){$this->db->rollBack();return false;}
            } else try {$this->run('INSERT INTO wset_analytics_dedup (site_id,event_id,received_at) VALUES (?,?,?)',[$site,$e['id'],$now->format('Y-m-d H:i:s')]);}
            catch(\PDOException $ex){if((int)($ex->errorInfo[1]??0)===1062){$this->db->rollBack();return false;}throw $ex;}
            $this->run('UPDATE wset_analytics_rate SET count=count+1 WHERE site_id=? AND minute_utc=?',[$site,$minute]);
            foreach($e['rows'] as $row) {
                [$metric,$dimension,$value]=$row;
                if(in_array($metric,['assistant_turn','assistant_conversation','assistant_gap','assistant_recommendation','assistant_preference','assistant_input_tokens','assistant_output_tokens','assistant_cost_micros','assistant_usage_samples'],true)){
                    $weight=$row[3]??1;if(!is_int($weight)||$weight<0||$weight>1000000000)reject(400,'invalid_weight');
                    $this->run('INSERT INTO wset_analytics_assistant_daily (site_id,day,metric,dimension,dimension_value,count) VALUES (?,?,?,?,?,?) '.($sqlite?'ON CONFLICT(site_id,day,metric,dimension,dimension_value) DO UPDATE SET count=count+excluded.count':'ON DUPLICATE KEY UPDATE count=count+VALUES(count)'),[$site,$day,$metric,$dimension,$value,$weight]);
                    continue;
                }
                $table=match($metric){'page_view','visit_start'=>'wset_analytics_daily','property_view','property_search','property_search_empty'=>'wset_analytics_estate_daily','contact_click','contact_form_open','contact_submission','favorite_add','favorite_remove','property_compare','recommendation_click'=>'wset_analytics_conversion_daily',default=>reject(400,'invalid_metric')};
                $this->run(str_replace('wset_analytics_daily',$table,'INSERT INTO wset_analytics_daily (site_id,day,metric,dimension,dimension_value,count) VALUES (?,?,?,?,?,1) '.($sqlite?'ON CONFLICT(site_id,day,metric,dimension,dimension_value) DO UPDATE SET count=count+1':'ON DUPLICATE KEY UPDATE count=count+1')),[$site,$day,$metric,$dimension,$value]);
            }
            $this->db->commit();return true;
        } catch(\Throwable $ex){if($this->db->inTransaction())$this->db->rollBack();throw $ex;}
    }
    public function report(string $from,string $to,string $scope='traffic'): array {
        if(!in_array($scope,['traffic','real_estate','smart_assistant','conversion'],true)) reject(400,'invalid_scope');
        $table=match($scope){'traffic'=>'wset_analytics_daily','real_estate'=>'wset_analytics_estate_daily','smart_assistant'=>'wset_analytics_assistant_daily','conversion'=>'wset_analytics_conversion_daily'};
        $rows=$this->run(str_replace('wset_analytics_daily',$table,'SELECT day,metric,dimension,dimension_value AS value,count FROM wset_analytics_daily WHERE site_id=? AND day BETWEEN ? AND ? ORDER BY day,metric,dimension,dimension_value LIMIT 80001'),[$this->cfg['siteId'],$from,$to])->fetchAll();
        if(count($rows)>80000) reject(413,'report_too_large');
        foreach($rows as &$r){$n=(string)$r['count'];if(strlen($n)>15) reject(503,'count_out_of_range');$r['count']=(int)$n;} unset($r);
        return ['schema'=>'wset-analytics-report-v1','siteId'=>$this->cfg['siteId'],'from'=>$from,'to'=>$to,'timezone'=>'UTC','generatedAt'=>utcNow()->format('Y-m-d\TH:i:s\Z'),'rows'=>$rows]+($scope!=='traffic'?['scope'=>$scope]:[]);
    }
    public function prune(\DateTimeImmutable $now): void {
        $now=$now->setTimezone(new \DateTimeZone('UTC'));
        $site=$this->cfg['siteId'];
        $this->run('DELETE FROM wset_analytics_dedup WHERE site_id=? AND received_at < ?',[$site,$now->modify('-2 days')->format('Y-m-d H:i:s')]);
        $this->run('DELETE FROM wset_analytics_rate WHERE site_id=? AND minute_utc < ?',[$site,$now->modify('-2 days')->format('Y-m-d H:i:s')]);
        $cutoff=$now->modify('-'.($this->cfg['retentionDays']-1).' days')->format('Y-m-d');
        $this->run('DELETE FROM wset_analytics_daily WHERE site_id=? AND day < ?',[$site,$cutoff]);
        $this->run('DELETE FROM wset_analytics_estate_daily WHERE site_id=? AND day < ?',[$site,$cutoff]);
        $this->run('DELETE FROM wset_analytics_assistant_daily WHERE site_id=? AND day < ?',[$site,$cutoff]);
        $this->run('DELETE FROM wset_analytics_conversion_daily WHERE site_id=? AND day < ?',[$site,$cutoff]);
    }
}
