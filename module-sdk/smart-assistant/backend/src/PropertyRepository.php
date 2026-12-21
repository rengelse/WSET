<?php
declare(strict_types=1);
namespace WSET;
final class PropertyRepository {
    public function __construct(private string $file, private ?array $loaded=null) {}
    public function all(): array {
        return $this->loaded ?? json_decode((string)file_get_contents($this->file),true,512,JSON_THROW_ON_ERROR);
    }
    public function find(string $id): ?array {
        foreach ($this->all() as $item) if ($item['id']===$id) return $item;
        return null;
    }
    public function suggestRelaxation(array $criteria): ?array {
        // Only relax one verifiable hard filter at a time; do not apply without consent.
        $labels=['max_beach_m'=>'max_beach_m','pool'=>'pool','type'=>'type','min_area_m2'=>'min_area_m2','min_bedrooms'=>'min_bedrooms','max_price'=>'max_price','city'=>'city'];
        foreach($labels as $key=>$label) {
            if(!array_key_exists($key,$criteria)) continue;
            $alternative=$criteria;unset($alternative[$key]);
            $matches=$this->search($alternative,PHP_INT_MAX);
            if($matches) return ['criteria'=>$alternative,'label'=>$label,'count'=>count($matches)];
        }
        return null;
    }
    public function search(array $criteria, int $limit=10): array {
        // A missing or malformed value can never satisfy a mandatory criterion.
        $items=array_values(array_filter($this->all(),static function(array $p) use ($criteria): bool {
            if(!WebsiteKnowledge::safeRecord($p)||($p['publication_status']??'published')!=='published'||($p['offer_type']??'sale')!=='sale')return false;
            foreach ($criteria as $key=>$required) {
                $column=match($key) {
                    'city'=>'city', 'province'=>'province', 'min_price'=>'price_eur','max_price'=>'price_eur', 'min_area_m2'=>'area_m2',
                    'min_bedrooms'=>'bedrooms', 'pool'=>'pool',
                    'max_beach_m'=>'distance_beach_m', 'type'=>'type','listing_category'=>'listing_category','pool_type'=>'pool_type','walking_beach'=>'walking_beach','sea_view'=>'sea_view', default=>null
                };
                if ($column===null) return false;
                if (!array_key_exists($column,$p) || $p[$column]===null) return false;
                $actual=$p[$column];
                if (in_array($key,['min_price','max_price','min_area_m2','min_bedrooms','max_beach_m'],true)) {
                    if (!is_numeric($actual) || !is_finite((float)$actual) || (float)$actual<0 || (in_array($key,['min_price','max_price','min_area_m2'],true) && (float)$actual<=0)) return false;
                    if ($key==='max_price' || $key==='max_beach_m') {
                        if ((float)$actual>(float)$required) return false;
                    } elseif ((float)$actual<(float)$required) return false;
                } elseif ($actual!==$required) return false;
            }
            return true;
        }));
        usort($items,static fn($a,$b)=>[($a['price_eur']??PHP_INT_MAX),($a['id']??'')]<=>[($b['price_eur']??PHP_INT_MAX),($b['id']??'')]);
        return array_slice($items,0,$limit);
    }

}
