'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('propertyInstall',Object.freeze({onContext:callback=>ipcRenderer.once('wset:property-install:context',(_event,data)=>callback(data)),submit:data=>ipcRenderer.send('wset:property-install:reply',data),cancel:()=>ipcRenderer.send('wset:property-install:reply',null)}));
