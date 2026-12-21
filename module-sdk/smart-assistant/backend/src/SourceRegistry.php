<?php
declare(strict_types=1);
namespace WSET;
final class SourceRegistry {
  public static function load(string $demoDir,?array $config=null,string $locale="no"):SourceAdapter {
    $config=$config??IntegrationConfig::read();
    if(($config['mode']??'demo')==='demo') {
      if(getenv('WSET_ASSISTANT_REQUIRE_LIVE')==='1')throw new \RuntimeException('Live source required');
      return new JsonSnapshotAdapter($demoDir);
    }
    if(($config['mode']??'')==='cbpm')return new CbpmLiveAdapter($config['web_root'],$config['snapshot_dir'],$locale);
    if(($config['mode']??'')!=='snapshot')throw new \RuntimeException('Unknown integration mode');
    return new JsonSnapshotAdapter((string)$config['snapshot_dir'],true,$locale);
  }
}
