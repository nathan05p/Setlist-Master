const fs = require('fs');

const replaceInFile = (f, from, to) => {
  let c = fs.readFileSync(f, 'utf8');
  c = c.replace(from, to);
  fs.writeFileSync(f, c);
  console.log('Fixed ' + f);
};

// CanvasBoard.tsx
replaceInFile('./src/components/canvas/CanvasBoard.tsx', 
  /type: 'CHORD', rotation: 0, z_index: 10,\s*x: initialX \+ offsetX,\s*y: initialY,\s*is_locked: false,\s*rotation: 0,\s*z_index: 10,/g, 
  "type: 'CHORD',\n              x: initialX + offsetX,\n              y: initialY,\n              is_locked: false,\n              rotation: 0,\n              z_index: 10,");

replaceInFile('./src/components/canvas/CanvasBoard.tsx', 
  /type: 'CHORD', rotation: 0, z_index: 10,/g, 
  "type: 'CHORD', rotation: 0, z_index: 10,"); // Wait, the previous one matched the duplicate, the rest is fine. But actually my first regex did a blanket replace. Let's fix the first regex mistake entirely.

let board = fs.readFileSync('./src/components/canvas/CanvasBoard.tsx', 'utf8');
board = board.replace(/type: 'CHORD', rotation: 0, z_index: 10,\s*x:/g, "type: 'CHORD',\n              x:");
board = board.replace(/type: 'CHORD', rotation: 0, z_index: 10,/g, "type: 'CHORD',"); // Revert my previous regex completely
// Then add rotation and z_index only where they are actually missing? 
// No, the TS error was: Property 'rotation', 'z_index' is missing in type... for new chord creation.
// Let's just restore original state first.
fs.writeFileSync('./src/components/canvas/CanvasBoard.tsx', board);


// PlanningCenterDashboard.tsx
replaceInFile('./src/components/ui-custom/PlanningCenterDashboard.tsx', 
  /itemType: string;/g, 
  "itemType: 'song' | 'header' | 'item' | 'media';");

replaceInFile('./src/components/ui-custom/PlanningCenterDashboard.tsx', 
  /itemType: string/g, 
  "itemType: 'song' | 'header' | 'item' | 'media'");


// CanvasWrapper.tsx
replaceInFile('./src/components/canvas/CanvasWrapper.tsx', 
  /sl\.songIds/g, 
  "sl?.songIds");

// WorkspaceHeader.tsx
replaceInFile('./src/components/ui-custom/WorkspaceHeader.tsx', 
  /sl\.songIds/g, 
  "sl?.songIds");
replaceInFile('./src/components/ui-custom/WorkspaceHeader.tsx', 
  /folder\.setlists/g, 
  "folder?.setlists");

// WorkspaceLeftPanel.tsx
replaceInFile('./src/components/ui-custom/WorkspaceLeftPanel.tsx', 
  /sl\.songIds/g, 
  "sl?.songIds");
replaceInFile('./src/components/ui-custom/WorkspaceLeftPanel.tsx', 
  /folder\.setlists/g, 
  "folder?.setlists");

