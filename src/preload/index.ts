import { contextBridge, ipcRenderer } from 'electron';

const petApi = {
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: () => ipcRenderer.send('pet:drag-move'),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  openMenu: () => ipcRenderer.send('pet:menu'),
};

export type PetApi = typeof petApi;

contextBridge.exposeInMainWorld('pet', petApi);
