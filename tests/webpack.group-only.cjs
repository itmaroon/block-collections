const path=require('path');const base=require('../webpack.config');
module.exports={...base,entry:{'blocks/design-group/index':path.resolve(__dirname,'../src/blocks/design-group/index.tsx'),'blocks/design-group/view':path.resolve(__dirname,'../src/blocks/design-group/view.ts')},output:{...base.output,clean:false}};
