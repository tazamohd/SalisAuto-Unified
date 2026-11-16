// node ../audit-2026-11-14/_work/lane01/ind.js <files...>  (from app/)
const fs=require('fs');
for(const f of process.argv.slice(2)){const s=fs.readFileSync(f,'utf8');const has=r=>r.test(s);
console.log(f.padEnd(55),[has(/use(Paged)?Collection\(|useQuery\(|useMutation\(|\w+Api\.\w+\(|request</)?'seam':'NOSEAM',has(/generated\/tables|data\/(fixtures|mock|demo)/)?'FIXTURE':'',
has(/LoadingState|<Loading|isLoading|isPending|ScreenFrame|ReportState|Skeleton/)?'L':'-',has(/ErrorState|isError|ReportState|ScreenFrame/)?'E':'-',has(/EmptyState|GapCard|NoData|emptyTitle|empty=/)?'Em':'-',has(/toast|SuccessState/)?'S':'-', 'lines='+s.split('\n').length].filter(Boolean).join(' '));}
