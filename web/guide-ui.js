// Ba bước phải làm một lần trong PoE2 để game tự dẫn đường.
import { T, h } from './common.js';
export const guideSteps = done => h('div', { className: 'dk-guide' }, h('ol', null, h('li', null, T('Trong game bấm ', 'In game press '), h('kbd', null, 'P')), h('li', null, T('Bấm Build Planner ở góc trái trên', 'Click Build Planner at the top left')), h('li', null, T('Chọn ', 'Choose '), h('b', null, 'Tempersmith'))), h('button', { className: 'main small', onclick: done }, T('Đã chọn', 'Done')));
