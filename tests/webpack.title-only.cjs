const path=require('path');const base=require('../webpack.config');
module.exports={...base,entry:{'blocks/design-title/index':path.resolve(__dirname,'../src/blocks/design-title/index.tsx'),'blocks/design-title/view':path.resolve(__dirname,'../src/blocks/design-title/view.ts')},output:{...base.output,clean:false}};
