const R='C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified/server'
export default ({
  root: R,
  resolve:{alias:{'@salis/contract/rules':R+'/../packages/contract/src/rules/index.ts','@salis/contract':R+'/../packages/contract/src/index.ts'}},
  test:{environment:'node',include:['tests/**/*.test.ts'],fileParallelism:false,testTimeout:30000,hookTimeout:20000},
})
