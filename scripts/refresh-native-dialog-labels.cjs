'use strict';
// Release-maintenance tool; not bundled or executed by the application.
// The projection is derived from the existing renderer register, never edited as a second dictionary.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ui=path.resolve(__dirname,'../designer/ui');
const file=path.join(ui,'native-dialog-labels.json');
const keys=Object.keys(JSON.parse(fs.readFileSync(file,'utf8'))).sort();
const window={},document={documentElement:{setAttribute(){}},getElementById(){return null},addEventListener(){}};
vm.runInNewContext(fs.readFileSync(path.join(ui,'app-i18n.js'),'utf8'),{window,document});
const api=window.cbpmDesignerUi,projection={};
for(const key of keys){
 api.setLanguage('en');const en=api.translate(key);
 api.setLanguage('es');const es=api.translate(key);
 projection[key]=[en,es];
}
fs.writeFileSync(file,JSON.stringify(projection,null,2)+'\n');
