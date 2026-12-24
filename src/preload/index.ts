import { contextBridge, ipcRenderer } from 'electron';
import type { PetState } from '../shared/pets';

const petApi = {
  poke: () => ipcRenderer.send('pet:poke'),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: () => ipcRenderer.send('pet:drag-move'),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  openMenu: () => ipcRenderer.send('pet:menu'),
  onState: (listener: (state: PetState) => void) => {
    ipcRenderer.on('pet:state', (_event, state: PetState) => listener(state));
  },
};

export type PetApi = typeof petApi;

contextBridge.exposeInMainWorld('pet', petApi);
