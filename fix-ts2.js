const fs = require('fs');

let c1 = fs.readFileSync('./src/components/canvas/CanvasWrapper.tsx', 'utf8');
c1 = c1.replace(/sl && sl\.songIds\.length > 0/g, "sl && sl?.songIds?.length > 0");
fs.writeFileSync('./src/components/canvas/CanvasWrapper.tsx', c1);

let c2 = fs.readFileSync('./src/components/ui-custom/WorkspaceHeader.tsx', 'utf8');
c2 = c2.replace(/sl && sl\.songIds\.length > 0/g, "sl && sl?.songIds?.length > 0");
c2 = c2.replace(/activeFolder\.setlists\.find/g, "activeFolder?.setlists?.find");
c2 = c2.replace(/const sl = activeFolder\?\.setlists\?\.find/g, "const sl = activeFolder?.setlists?.find");
fs.writeFileSync('./src/components/ui-custom/WorkspaceHeader.tsx', c2);

let c3 = fs.readFileSync('./src/components/ui-custom/WorkspaceLeftPanel.tsx', 'utf8');
c3 = c3.replace(/sl && sl\.songIds\.length > 0/g, "sl && sl?.songIds?.length > 0");
c3 = c3.replace(/folder\.setlists\.find/g, "folder?.setlists?.find");
fs.writeFileSync('./src/components/ui-custom/WorkspaceLeftPanel.tsx', c3);

let c4 = fs.readFileSync('./src/components/ui-custom/PlanningCenterDashboard.tsx', 'utf8');
c4 = c4.replace(/itemType: 'item',/g, "itemType: 'item' as const,");
c4 = c4.replace(/itemType: 'song',/g, "itemType: 'song' as const,");
c4 = c4.replace(/itemType: 'header',/g, "itemType: 'header' as const,");
fs.writeFileSync('./src/components/ui-custom/PlanningCenterDashboard.tsx', c4);
