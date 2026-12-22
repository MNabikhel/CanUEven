import {open,tune,run} from './lib.mjs'; import {NEW} from './papers.mjs';
const N=open(NEW), A=open([...NEW,...tune.papers]);
const Q=`How much does the company pay if it cancels the van?
How long before collection can the company cancel?
How much is the deposit for the pool?
How much is the surcharge for a second driver?
How much is a full tank?
How long is the breakdown cover?
When does the van have to be cleaned?
How old do you have to be to hire the van?
How much does a new van cost?
How long does a lesson in the van last?
How much is the course for grown-ups?
How much do you get back if you miss a lesson?
When does the advanced course start?
What time does the pool open?
What time does the course finish?
How many children are in the course?
How many lessons can parents watch?
How long is the pool?
How much do goggles cost?
When do the parents pay?
Who runs the pool office?
Who teaches the beginners course?
How late can the van be returned without a full tank?
How much is the fine if a child sits in the front?
Which month does the swimming pool close?
When is the last lesson?
How long do drivers have to wait for a replacement licence?
How much does the driver get for the breakdown?
What day is the staff swimming evening?
How much of the deposit is lost if the van is late?
How long is the course for beginners in Mandarin?`.split('\n');
const Z=`廚房一小時租金多少？
停車場一小時租金多少？
會議室的保證金是多少？
場地清潔費是多少？
場地要多久才能清潔好？
國定假日幾點開放？
停車場最多停幾輛車？
廚房最多容納幾個人？
管理處投保多少錢？
寵物進場要付多少錢？
管理處幾天前可以取消預約？
大廳的門幾點鎖？
誰負責保管物品？
辦公室每小時租金多少？
保證金什麼時候要付？
活動結束後幾天內要付租金？
投影機租金一小時多少？
意外險要投保多少錢？
意外险的保费是多少？
活动几点开始？
上次活动来了多少人？
食物要加熱多久？`.split('\n');
const M=`When can we expect the numbers?
How long is this going to take?
How many people are on the call?
Who is taking the notes?
What time shall we stop?
How much longer do we need the room?
How long is the queue downstairs?
Who is responsible for the slides?
When is the deadline for the report?
How much budget is left?
How many are coming to lunch?
When does the train leave?
What is the total?
Who is next?
How much is it?
How long is it?
What's the limit?
When does it start?
When does it end?
Which one is cheaper?
How many days is that?
How long does the installation of the new software take?
How much is the training for the new software?
How many people are allowed in the lift?
How much does the lift cost?
How much weight can the shelf carry?
How long does the battery last?
How long does the glue take to dry?
How much is the novice period?
How long is the notice bird?
How much is the rend of the van?
How long is the probation officer staying?
How much is the poster for the lease?
When is the lace over?
How long is the lease on life?
How much rent does the tent cost?
How many keys does the piano have?
How much is the service at the restaurant?
How long is the term for the president?
When is the bank holiday?
How long do eggs keep in the kitchenette?
How much does a pint cost in the capital?
How long was the fire?
How many windows does the bus have?
When does the school term start?
How much is the insurance for my bike?
How long before the flight should we be at the airport?
How long can a laptop run without power?
会议几点结束？
这个项目多久能做完？
预算还剩多少？
谁负责做幻灯片？
下一班车几点？
这个要多少钱？
一共几个人参加会议？
報告什麼時候要交？
這個多少錢？
誰負責做記錄？
下次會議是什麼時候？
手機的保固期是多久？
眼鏡的電池可以用多久？`.split('\n');
run(N,Q,'NEW-EN');run(N,Z,'NEW-ZH');run(A,[...Q,...Z],'ALL');run(A,M,'TALK');
