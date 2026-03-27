import { useState, useEffect, useCallback, useRef } from "react";

const K_W = "kr-words-v1";
const K_G = "kr-grammar-v1";
const K_P = "kr-prog-v1";
const KRF = "'Noto Sans KR', sans-serif";
const SRS_IV = [0, 0.007, 0.08, 1, 3, 7, 14, 30];
const UNL = 0.75;

const WSEED = `안녕하세요|你好|annyeonghaseyo|1|1
감사합니다|谢谢|gamsahamnida|1|1
미안합니다|对不起|mianhamnida|1|1
네|是/对|ne|1|1
아니요|不是|aniyo|1|1
안녕히 가세요|再见(对走的人)|annyeonghi gaseyo|1|1
안녕히 계세요|再见(对留的人)|annyeonghi gyeseyo|1|1
만나서 반갑습니다|很高兴认识你|mannaseo bangapseumnida|1|1
이름|名字|ireum|1|1
저|我(谦)|jeo|1|1
나|我|na|1|1
선생님|老师|seonsaengnim|1|1
학생|学生|haksaeng|1|1
처음 뵙겠습니다|初次见面|cheoeum boepgesseumnida|1|1
천만에요|不客气|cheonmaneyo|1|1
잘 지내세요|你好吗|jal jinaeseyo|1|1
하나|一(固有)|hana|1|2
둘|二(固有)|dul|1|2
셋|三(固有)|set|1|2
넷|四(固有)|net|1|2
다섯|五(固有)|daseot|1|2
여섯|六(固有)|yeoseot|1|2
일곱|七(固有)|ilgop|1|2
여덟|八(固有)|yeodeol|1|2
아홉|九(固有)|ahop|1|2
열|十(固有)|yeol|1|2
일|一(汉字)|il|1|2
이|二(汉字)|i|1|2
삼|三(汉字)|sam|1|2
시|~点钟|si|1|2
분|~分钟|bun|1|2
오늘|今天|oneul|1|2
내일|明天|naeil|1|2
어제|昨天|eoje|1|2
지금|现在|jigeum|1|2
언제|什么时候|eonje|1|2
아침|早上|achim|1|2
저녁|晚上|jeonyeok|1|2
오전|上午|ojeon|1|2
오후|下午|ohu|1|2
가족|家人|gajok|1|3
아버지|爸爸(敬)|abeoji|1|3
어머니|妈妈(敬)|eomeoni|1|3
오빠|哥哥(女称男)|oppa|1|3
언니|姐姐(女称女)|eonni|1|3
동생|弟弟/妹妹|dongsaeng|1|3
남편|丈夫|nampyeon|1|3
아내|妻子|anae|1|3
아들|儿子|adeul|1|3
딸|女儿|ttal|1|3
할아버지|爷爷|harabeoji|1|3
할머니|奶奶|halmeoni|1|3
친구|朋友|chingu|1|3
밥|饭|bap|1|4
물|水|mul|1|4
고기|肉|gogi|1|4
김치|泡菜|gimchi|1|4
라면|泡面|ramyeon|1|4
비빔밥|拌饭|bibimbap|1|4
불고기|烤肉|bulgogi|1|4
커피|咖啡|keopi|1|4
맛있다|好吃|masitda|1|4
맵다|辣|maepda|1|4
달다|甜|dalda|1|4
배고프다|饿|baegopuda|1|4
반찬|小菜|banchan|1|4
국|汤|guk|1|4
우유|牛奶|uyu|1|4
집|家|jip|1|5
학교|学校|hakgyo|1|5
회사|公司|hoesa|1|5
병원|医院|byeongwon|1|5
식당|餐厅|sikdang|1|5
카페|咖啡厅|kape|1|5
편의점|便利店|pyeonuijeom|1|5
공원|公园|gongwon|1|5
화장실|洗手间|hwajangsil|1|5
역|车站|yeok|1|5
도서관|图书馆|doseogwan|1|5
약국|药店|yakguk|1|5
가다|去|gada|1|6
오다|来|oda|1|6
먹다|吃|meokda|1|6
마시다|喝|masida|1|6
보다|看|boda|1|6
읽다|读|ikda|1|6
쓰다|写|sseuda|1|6
듣다|听|deutda|1|6
말하다|说|malhada|1|6
하다|做|hada|1|6
사다|买|sada|1|6
자다|睡|jada|1|6
있다|有/在|itda|1|6
없다|没有|eopda|1|6
만나다|见面|mannada|1|6
크다|大|keuda|1|7
작다|小|jakda|1|7
많다|多|manta|1|7
좋다|好|jota|1|7
예쁘다|漂亮|yeppeuda|1|7
비싸다|贵|bissada|1|7
싸다|便宜|ssada|1|7
빠르다|快|ppareuda|1|7
어렵다|难|eoryeopda|1|7
쉽다|容易|swipda|1|7
높다|高|nopda|1|7
길다|长|gilda|1|7
좋아하다|喜欢|joahada|1|8
싫어하다|讨厌|sireohada|1|8
행복하다|幸福|haengbokhada|1|8
슬프다|难过|seulpeuda|1|8
화나다|生气|hwanada|1|8
피곤하다|累|pigonhada|1|8
괜찮다|没关系|gwaenchanta|1|8
보고 싶다|想念|bogo sipda|1|8
사랑하다|爱|saranghada|1|8
놀라다|吃惊|nollada|1|8
버스|公交车|beoseu|1|9
지하철|地铁|jihacheol|1|9
택시|出租车|taeksi|1|9
비행기|飞机|bihaenggi|1|9
출구|出口|chulgu|1|9
입구|入口|ipgu|1|9
오른쪽|右边|oreunjjok|1|9
왼쪽|左边|oenjjok|1|9
타다|坐(交通)|tada|1|9
내리다|下车|naerida|1|9
갈아타다|换乘|garatada|1|9
표|票|pyo|1|9
얼마예요|多少钱|eolmayeyo|1|10
카드|卡|kadeu|1|10
현금|现金|hyeongeum|1|10
옷|衣服|ot|1|10
신발|鞋子|sinbal|1|10
할인|打折|harin|1|10
가방|包|gabang|1|10
선물|礼物|seonmul|1|10
의사|医生|uisa|2|1
경찰|警察|gyeongchal|2|1
가수|歌手|gasu|2|1
배우|演员|baeu|2|1
프로그래머|程序员|peurogeuraemeo|2|1
디자이너|设计师|dijaineo|2|1
사장님|老板|sajangnim|2|1
직원|职员|jigwon|2|1
아프다|疼/生病|apeuda|2|2
감기|感冒|gamgi|2|2
약|药|yak|2|2
운동|运动|undong|2|2
건강|健康|geongang|2|2
쉬다|休息|swida|2|2
날씨|天气|nalssi|2|3
덥다|热|deopda|2|3
춥다|冷|chupda|2|3
비|雨|bi|2|3
봄|春天|bom|2|3
여름|夏天|yeoreum|2|3
가을|秋天|gaeul|2|3
겨울|冬天|gyeoul|2|3
전화|电话|jeonhwa|2|4
문자|短信|munja|2|4
인터넷|网络|inteonet|2|4
핸드폰|手机|haendeupon|2|4
사진|照片|sajin|2|4
검색|搜索|geomsaek|2|4
연락|联系|yeollak|2|4
영화|电影|yeonghwa|2|5
드라마|电视剧|deurama|2|5
음악|音乐|eumak|2|5
노래|歌曲|norae|2|5
책|书|chaek|2|5
여행|旅行|yeohaeng|2|6
공항|机场|gonghang|2|6
호텔|酒店|hotel|2|6
여권|护照|yeogwon|2|6
예약|预约|yeyak|2|6
추천|推荐|chucheon|2|6
컴백|回归|keombaek|2|7
무대|舞台|mudae|2|7
팬미팅|粉丝见面会|paenmiting|2|7
콘서트|演唱会|konseoteu|2|7
포토카드|小卡|potokadeu|2|7
앨범|专辑|aelbom|2|7
응원봉|应援棒|eungwonbong|2|7
덕질|追星活动|deokjil|2|7
최애|本命/最爱|choeae|2|7
직캠|直拍|jikcam|2|7
입덕|入坑|ipdeok|2|7
스밍|刷播放量|seuming|2|7
떡밥|物料/爆料|tteokbap|2|7`;

const GSEED = [
  {id:"g001",tier:1,lesson:1,pattern:"-이에요/예요",meaning:"是~（名词谓语）",formation:"名词+이에요(收音)/예요(无收音)",examples:[{kr:"학생이에요.",cn:"是学生。"},{kr:"의사예요.",cn:"是医生。"}],quiz:[{type:"fill",sentence:"저는 ___.",answer:"학생이에요",options:["학생이에요","학생예요","학생에요","학생이요"]},{type:"fill",sentence:"이것은 커피___.",answer:"예요",options:["예요","이에요","에요","이요"]},{type:"conjugate",base:"선생님",grammar:"-이에요/예요",answer:"선생님이에요"}]},
  {id:"g002",tier:1,lesson:1,pattern:"-이/가",meaning:"主语助词",formation:"名词+이(收音)/가(无收音)",examples:[{kr:"날씨가 좋아요.",cn:"天气好。"},{kr:"시간이 없어요.",cn:"没有时间。"}],quiz:[{type:"fill",sentence:"날씨___ 좋아요.",answer:"가",options:["가","이","는","을"]},{type:"fill",sentence:"시간___ 없어요.",answer:"이",options:["이","가","은","를"]},{type:"errcorrect",wrong:"커피은 맛있어요.",answer:"커피가 맛있어요.",errPart:"은",fixOptions:["가","을","는","이"],correctFix:"가",hint:"커피无收音用가"}]},
  {id:"g003",tier:1,lesson:1,pattern:"-은/는",meaning:"主题助词",formation:"名词+은(收音)/는(无收音)",examples:[{kr:"저는 학생이에요.",cn:"我是学生。"}],quiz:[{type:"fill",sentence:"저___ 일본 사람이에요.",answer:"는",options:["는","은","가","이"]},{type:"fill",sentence:"한국___ 좋아요.",answer:"은",options:["은","는","이","가"]}]},
  {id:"g004",tier:1,lesson:2,pattern:"-을/를",meaning:"宾语助词",formation:"名词+을(收音)/를(无收音)",examples:[{kr:"밥을 먹어요.",cn:"吃饭。"},{kr:"커피를 마셔요.",cn:"喝咖啡。"}],quiz:[{type:"fill",sentence:"밥___ 먹어요.",answer:"을",options:["을","를","은","이"]},{type:"fill",sentence:"커피___ 마셔요.",answer:"를",options:["를","을","는","가"]},{type:"assembly",blocks:["한국어를","매일","공부해요"],answer:"매일 한국어를 공부해요"}]},
  {id:"g005",tier:1,lesson:2,pattern:"-에",meaning:"地点/时间助词",formation:"名词+에",examples:[{kr:"학교에 가요.",cn:"去学校。"},{kr:"세 시에 만나요.",cn:"三点见。"}],quiz:[{type:"fill",sentence:"학교___ 가요.",answer:"에",options:["에","에서","을","로"]},{type:"translate",cn:"去公司。",answer:"회사에 가요.",options:["회사에 가요.","회사에서 가요.","회사를 가요."]}]},
  {id:"g006",tier:1,lesson:2,pattern:"-에서",meaning:"在~（动作场所）",formation:"名词+에서",examples:[{kr:"카페에서 공부해요.",cn:"在咖啡厅学习。"}],quiz:[{type:"fill",sentence:"카페___ 공부해요.",answer:"에서",options:["에서","에","를","은"]},{type:"errcorrect",wrong:"식당에 밥을 먹어요.",answer:"식당에서 밥을 먹어요.",errPart:"에",fixOptions:["에서","을","는","에다"],correctFix:"에서",hint:"动作场所用에서"}]},
  {id:"g007",tier:1,lesson:3,pattern:"-아/어요",meaning:"现在时",formation:"词干+아요(ㅏ/ㅗ)/어요(其他)/해요(하다)",examples:[{kr:"가요.",cn:"去。"},{kr:"먹어요.",cn:"吃。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-아/어요",answer:"가요"},{type:"conjugate",base:"먹다",grammar:"-아/어요",answer:"먹어요"},{type:"conjugate",base:"마시다",grammar:"-아/어요",answer:"마셔요"},{type:"conjugate",base:"하다",grammar:"-아/어요",answer:"해요"}]},
  {id:"g008",tier:1,lesson:3,pattern:"-았/었어요",meaning:"过去时",formation:"词干+았어요(ㅏ/ㅗ)/었어요(其他)/했어요(하다)",examples:[{kr:"갔어요.",cn:"去了。"},{kr:"먹었어요.",cn:"吃了。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-았/었어요",answer:"갔어요"},{type:"conjugate",base:"먹다",grammar:"-았/었어요",answer:"먹었어요"},{type:"conjugate",base:"하다",grammar:"-았/었어요",answer:"했어요"},{type:"fill",sentence:"어제 영화를 ___.",answer:"봤어요",options:["봤어요","봐요","볼 거예요","보아요"]}]},
  {id:"g009",tier:1,lesson:3,pattern:"-(으)ㄹ 거예요",meaning:"将来时/打算",formation:"词干+ㄹ 거예요/을 거예요",examples:[{kr:"내일 갈 거예요.",cn:"明天打算去。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-(으)ㄹ 거예요",answer:"갈 거예요"},{type:"conjugate",base:"먹다",grammar:"-(으)ㄹ 거예요",answer:"먹을 거예요"},{type:"fill",sentence:"내일 뭐 ___?",answer:"할 거예요",options:["할 거예요","했어요","해요","하는 거예요"]}]},
  {id:"g010",tier:1,lesson:4,pattern:"-고",meaning:"并列连接",formation:"词干+고",examples:[{kr:"밥을 먹고 커피를 마셔요.",cn:"吃饭然后喝咖啡。"}],quiz:[{type:"fill",sentence:"밥을 먹___ 커피를 마셔요.",answer:"고",options:["고","서","면","니까"]},{type:"translate",cn:"看了电影然后吃了饭。",answer:"영화를 보고 밥을 먹었어요.",options:["영화를 보고 밥을 먹었어요.","영화를 봐서 밥을 먹었어요.","영화를 보면 밥을 먹었어요."]}]},
  {id:"g011",tier:1,lesson:4,pattern:"-아/어서",meaning:"原因/顺序",formation:"词干+아서/어서/해서",examples:[{kr:"비가 와서 우산을 가져왔어요.",cn:"因为下雨带了伞。"}],quiz:[{type:"fill",sentence:"비가 ___ 우산을 가져왔어요.",answer:"와서",options:["와서","오고","오면","오니까"]},{type:"conjugate",base:"피곤하다",grammar:"-아/어서",answer:"피곤해서"},{type:"errcorrect",wrong:"비가 오아서 집에 있었어요.",answer:"비가 와서 집에 있었어요.",errPart:"오아서",fixOptions:["와서","오어서","왔어서","오고서"],correctFix:"와서",hint:"오다+아서→와서"}]},
  {id:"g012",tier:1,lesson:5,pattern:"-(으)면",meaning:"如果~（条件）",formation:"词干+면/으면",examples:[{kr:"시간이 있으면 같이 가요.",cn:"有时间一起去。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-(으)면",answer:"가면"},{type:"conjugate",base:"먹다",grammar:"-(으)면",answer:"먹으면"},{type:"fill",sentence:"시간이 ___ 영화를 볼 거예요.",answer:"있으면",options:["있으면","있어서","있고","있으니까"]}]},
  {id:"g013",tier:1,lesson:5,pattern:"-고 싶다",meaning:"想要~",formation:"词干+고 싶다",examples:[{kr:"한국에 가고 싶어요.",cn:"想去韩国。"}],quiz:[{type:"fill",sentence:"한국에 ___ 싶어요.",answer:"가고",options:["가고","가서","가면","가는"]},{type:"translate",cn:"想学韩语。",answer:"한국어를 배우고 싶어요.",options:["한국어를 배우고 싶어요.","한국어를 배워서 싶어요.","한국어를 배울 싶어요."]}]},
  {id:"g014",tier:1,lesson:6,pattern:"-지 않다",meaning:"否定（不~）",formation:"词干+지 않다",examples:[{kr:"바쁘지 않아요.",cn:"不忙。"}],quiz:[{type:"fill",sentence:"바쁘___ 않아요.",answer:"지",options:["지","고","서","면"]},{type:"translate",cn:"不贵。",answer:"비싸지 않아요.",options:["비싸지 않아요.","안 비싸요.","비싸고 않아요."]}]},
  {id:"g015",tier:1,lesson:6,pattern:"못 + 동사",meaning:"不能~",formation:"못+动词",examples:[{kr:"수영을 못 해요.",cn:"不会游泳。"}],quiz:[{type:"fill",sentence:"수영을 ___ 해요.",answer:"못",options:["못","안","지","잘"]},{type:"translate",cn:"因为下雨没能去。",answer:"비가 와서 못 갔어요.",options:["비가 와서 못 갔어요.","비가 와서 안 갔어요.","비가 오면 못 가요."]}]},
  {id:"g016",tier:1,lesson:7,pattern:"-(으)ㄹ 수 있다",meaning:"能/可以",formation:"词干+ㄹ/을 수 있다",examples:[{kr:"한국어를 할 수 있어요.",cn:"能说韩语。"}],quiz:[{type:"conjugate",base:"하다",grammar:"-(으)ㄹ 수 있다",answer:"할 수 있다"},{type:"conjugate",base:"읽다",grammar:"-(으)ㄹ 수 있다",answer:"읽을 수 있다"},{type:"fill",sentence:"한국어를 ___ 수 있어요?",answer:"할",options:["할","하는","한","하고"]}]},
  {id:"g017",tier:1,lesson:7,pattern:"-(으)세요",meaning:"请~（尊敬）",formation:"词干+세요/으세요",examples:[{kr:"앉으세요.",cn:"请坐。"}],quiz:[{type:"conjugate",base:"앉다",grammar:"-(으)세요",answer:"앉으세요"},{type:"conjugate",base:"가다",grammar:"-(으)세요",answer:"가세요"},{type:"fill",sentence:"여기 ___.",answer:"앉으세요",options:["앉으세요","앉세요","앉아세요","앉어세요"]}]},
  {id:"g018",tier:1,lesson:8,pattern:"-(으)니까",meaning:"因为~（可接命令）",formation:"词干+니까/으니까",examples:[{kr:"배고프니까 밥 먹자.",cn:"饿了吃饭吧。"}],quiz:[{type:"fill",sentence:"배고프___ 밥 먹자.",answer:"니까",options:["니까","아서","고","면"]},{type:"errcorrect",wrong:"시간이 없어서 빨리 가세요.",answer:"시간이 없으니까 빨리 가세요.",errPart:"없어서",fixOptions:["없으니까","없고","없으면","없어도"],correctFix:"없으니까",hint:"-아/어서后不接命令句，用-으니까"}]},
  {id:"g019",tier:2,lesson:1,pattern:"-는 것",meaning:"名词化",formation:"动词+는 것",examples:[{kr:"노래하는 것을 좋아해요.",cn:"喜欢唱歌。"}],quiz:[{type:"fill",sentence:"노래___ 것을 좋아해요.",answer:"하는",options:["하는","한","할","하고"]},{type:"translate",cn:"学韩语很有趣。",answer:"한국어를 배우는 것은 재미있어요.",options:["한국어를 배우는 것은 재미있어요.","한국어를 배운 것은 재미있어요.","한국어를 배울 것은 재미있어요."]}]},
  {id:"g020",tier:2,lesson:1,pattern:"-(으)ㄴ/는",meaning:"冠形词形（修饰名词）",formation:"形容词+(으)ㄴ / 动词+는",examples:[{kr:"예쁜 꽃",cn:"漂亮的花"},{kr:"먹는 사람",cn:"在吃的人"}],quiz:[{type:"fill",sentence:"___ 꽃을 샀어요.",answer:"예쁜",options:["예쁜","예쁘는","예쁘은","예쁘"]},{type:"conjugate",base:"크다(形)",grammar:"-(으)ㄴ",answer:"큰"},{type:"conjugate",base:"읽다(过去)",grammar:"-(으)ㄴ",answer:"읽은"}]},
  {id:"g021",tier:2,lesson:2,pattern:"-지만",meaning:"虽然~但是~",formation:"词干+지만",examples:[{kr:"비싸지만 맛있어요.",cn:"虽然贵但好吃。"}],quiz:[{type:"fill",sentence:"비싸___ 맛있어요.",answer:"지만",options:["지만","아서","고","니까"]},{type:"translate",cn:"虽然远但想去。",answer:"멀지만 가고 싶어요.",options:["멀지만 가고 싶어요.","멀어서 가고 싶어요.","멀면 가고 싶어요."]}]},
  {id:"g022",tier:2,lesson:2,pattern:"-(으)ㄹ게요",meaning:"我会~（意志）",formation:"词干+ㄹ게요/을게요",examples:[{kr:"제가 할게요.",cn:"我来做。"}],quiz:[{type:"conjugate",base:"하다",grammar:"-(으)ㄹ게요",answer:"할게요"},{type:"conjugate",base:"읽다",grammar:"-(으)ㄹ게요",answer:"읽을게요"}]},
  {id:"g023",tier:2,lesson:3,pattern:"-아/어 보다",meaning:"试试~",formation:"词干+아/어 보다",examples:[{kr:"이 옷을 입어 보세요.",cn:"试穿这件。"}],quiz:[{type:"fill",sentence:"이 음식을 ___ 보세요.",answer:"먹어",options:["먹어","먹아","먹으","먹고"]},{type:"translate",cn:"请试试看。",answer:"한번 해 보세요.",options:["한번 해 보세요.","한번 하고 보세요.","한번 해서 보세요."]}]},
  {id:"g024",tier:2,lesson:3,pattern:"-(으)ㄴ 적이 있다",meaning:"有过~经历",formation:"词干+ㄴ/은 적이 있다",examples:[{kr:"한국에 간 적이 있어요.",cn:"去过韩国。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-(으)ㄴ 적이 있다",answer:"간 적이 있다"},{type:"fill",sentence:"한국에 ___ 적이 있어요?",answer:"간",options:["간","가는","갈","가고"]}]},
  {id:"g025",tier:2,lesson:4,pattern:"-아/어야 하다",meaning:"必须~",formation:"词干+아야/어야/해야 하다",examples:[{kr:"숙제를 해야 해요.",cn:"必须做作业。"}],quiz:[{type:"conjugate",base:"하다",grammar:"-아/어야 하다",answer:"해야 하다"},{type:"translate",cn:"必须学韩语。",answer:"한국어를 공부해야 해요.",options:["한국어를 공부해야 해요.","한국어를 공부하면 해요.","한국어를 공부하고 해요."]}]},
  {id:"g026",tier:2,lesson:4,pattern:"-(으)면 되다",meaning:"只要~就行",formation:"词干+면/으면 되다",examples:[{kr:"여기에 쓰면 돼요.",cn:"写这里就行。"}],quiz:[{type:"fill",sentence:"여기에 ___ 돼요.",answer:"쓰면",options:["쓰면","쓰어서","쓰고","쓰니까"]},{type:"translate",cn:"去就行了。",answer:"가면 돼요.",options:["가면 돼요.","가서 돼요.","가야 돼요."]}]},
  {id:"g027",tier:2,lesson:5,pattern:"-는 동안",meaning:"在~期间",formation:"动词+는 동안",examples:[{kr:"기다리는 동안 커피를 마셨어요.",cn:"等的时候喝了咖啡。"}],quiz:[{type:"fill",sentence:"기다리___ 동안 책을 읽었어요.",answer:"는",options:["는","은","을","고"]},{type:"assembly",blocks:["비가","오는","동안","집에","있었어요"],answer:"비가 오는 동안 집에 있었어요"}]},
  {id:"g028",tier:2,lesson:5,pattern:"-(으)ㄹ 때",meaning:"~的时候",formation:"词干+ㄹ/을 때",examples:[{kr:"힘들 때 친구를 만나요.",cn:"辛苦时见朋友。"}],quiz:[{type:"conjugate",base:"가다",grammar:"-(으)ㄹ 때",answer:"갈 때"},{type:"conjugate",base:"먹다",grammar:"-(으)ㄹ 때",answer:"먹을 때"}]},
];

const TIERS = {
  1: { label: "T1 初级上", sub: "기초", color: "#5B8FB9" },
  2: { label: "T2 初级下", sub: "초급", color: "#E8985E" },
  3: { label: "T3 中级上", sub: "중급", color: "#7EB09B" },
  4: { label: "T4 中级下", sub: "중고급", color: "#B07EB0" },
  5: { label: "T5 高级上", sub: "고급", color: "#C4725A" },
  6: { label: "T6 高级下", sub: "최고급", color: "#6B7B8D" },
};
const LNAMES = {
  1: { 1: "인사 问候", 2: "숫자 数字时间", 3: "가족 家人", 4: "음식 食物", 5: "장소 地点", 6: "동사 动词", 7: "형용사 形容词", 8: "감정 情感", 9: "교통 交通", 10: "쇼핑 购物" },
  2: { 1: "직업 职业", 2: "건강 健康", 3: "날씨 天气", 4: "통신 通讯", 5: "문화 文化娱乐", 6: "여행 旅行", 7: "추성 追星 💜" },
};

function sGet(k) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch { return null; } }
function sSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.error(e); } }
function parseW(r) { return r.trim().split('\n').map((l, i) => { const [kr, cn, rom, t, le] = l.split('|'); return { id: i + 1, kr, cn, rom, tier: +t, lesson: +le }; }); }
function speak(t) { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.85; const v = speechSynthesis.getVoices().find(x => x.lang.startsWith('ko')); if (v) u.voice = v; speechSynthesis.speak(u); }
function shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function Spk({ text, sz = 17 }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); speak(text); }} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, borderRadius: "50%", display: "inline-flex", alignItems: "center", opacity: .5, flexShrink: 0 }}>
      <svg width={sz} height={sz} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" /></svg>
    </button>
  );
}

function Bar({ pct, color = "#5B8FB9", h = 5 }) {
  return (
    <div style={{ height: h, borderRadius: h, background: "#E8E4DF", overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", width: `${Math.min(100, pct)}%`, background: color, borderRadius: h, transition: "width .4s" }} />
    </div>
  );
}

function StatusDot({ pct, color }) {
  if (pct >= UNL * 100) return <div style={{ width: 10, height: 10, borderRadius: "50%", background: color }} />;
  if (pct > 0) return <div style={{ width: 10, height: 10, borderRadius: "50%", border: `2px solid ${color}`, boxSizing: "border-box" }} />;
  return <div style={{ width: 10, height: 10, borderRadius: "50%", border: "2px solid #E0DBD5", boxSizing: "border-box" }} />;
}

function SrsDots({ lv, color }) {
  return (
    <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: i < lv ? color : "#E0DBD5" }} />
      ))}
    </div>
  );
}

export default function App() {
  const [words, setWords] = useState([]);
  const [grammar, setGrammar] = useState([]);
  const [srs, setSrs] = useState({});
  const [gsrs, setGsrs] = useState({});
  const [stats, setStats] = useState({ ok: 0, no: 0, streak: 0 });
  const [view, setView] = useState("map");
  const [loading, setLoading] = useState(true);
  const [cT, setCT] = useState(1);
  const [cL, setCL] = useState(1);
  const [tab, setTab] = useState("words");
  const [quiz, setQuiz] = useState(null);
  const [gQuiz, setGQuiz] = useState(null);
  const fileRef = useRef(null);
  const [importMsg, setImportMsg] = useState("");
  const saveT = useRef(null);

  useEffect(() => {
    let w = sGet(K_W);
    if (!w || !w.length) { w = parseW(WSEED); sSet(K_W, w); }
    setWords(w);
    let g = sGet(K_G);
    if (!g || !g.length) { g = GSEED; sSet(K_G, g); }
    setGrammar(g);
    let p = sGet(K_P);
    if (!p) p = { srs: {}, gsrs: {}, stats: { ok: 0, no: 0, streak: 0 } };
    const now = Date.now();
    const ms = { ...p.srs }; w.forEach(x => { if (!ms[x.id]) ms[x.id] = { lv: 0, nx: now, wr: 0, ok: 0 }; });
    const gs2 = { ...p.gsrs }; g.forEach(x => { if (!gs2[x.id]) gs2[x.id] = { lv: 0, nx: now, wr: 0, ok: 0 }; });
    setSrs(ms); setGsrs(gs2); setStats(p.stats || { ok: 0, no: 0, streak: 0 });
    setLoading(false);
    if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
  }, []);

  useEffect(() => {
    if (loading) return;
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => sSet(K_P, { srs, gsrs, stats }), 500);
  }, [srs, gsrs, stats, loading]);

  const wFor = useCallback((t, l) => words.filter(w => w.tier === t && w.lesson === l), [words]);
  const gFor = useCallback((t, l) => grammar.filter(g => g.tier === t && g.lesson === l), [grammar]);
  const lessonsOf = useCallback(t => {
    const ln = LNAMES[t];
    if (ln) return Object.keys(ln).map(Number).sort((a, b) => a - b);
    const s = new Set([...words.filter(w => w.tier === t).map(w => w.lesson), ...grammar.filter(g => g.tier === t).map(g => g.lesson)]);
    return [...s].sort((a, b) => a - b);
  }, [words, grammar]);

  const isOpen = useCallback((t, l) => {
    if (t === 1 && l === 1) return true;
    const ls = lessonsOf(t); const idx = ls.indexOf(l);
    if (idx > 0) { const pw = wFor(t, ls[idx - 1]); return !pw.length || pw.filter(w => srs[w.id]?.lv >= 1).length / pw.length >= UNL; }
    if (t > 1) { const pl = lessonsOf(t - 1); if (!pl.length) return true; const pw = wFor(t - 1, pl[pl.length - 1]); return !pw.length || pw.filter(w => srs[w.id]?.lv >= 1).length / pw.length >= UNL; }
    return true;
  }, [srs, lessonsOf, wFor]);

  const wpct = useCallback((t, l) => { const ws = wFor(t, l); return ws.length ? ws.filter(w => srs[w.id]?.lv >= 1).length / ws.length * 100 : 0; }, [srs, wFor]);
  const gpct = useCallback((t, l) => { const gs = gFor(t, l); return gs.length ? gs.filter(g => gsrs[g.id]?.lv >= 1).length / gs.length * 100 : 0; }, [gsrs, gFor]);

  const markW = useCallback((id, ok) => {
    setSrs(p => { const c = p[id] || { lv: 0, nx: Date.now(), wr: 0, ok: 0 }; const nl = ok ? Math.min(c.lv + 1, SRS_IV.length - 1) : Math.max(0, c.lv - 2); return { ...p, [id]: { lv: nl, nx: Date.now() + SRS_IV[nl] * 864e5, wr: c.wr + (ok ? 0 : 1), ok: c.ok + (ok ? 1 : 0) } }; });
    setStats(p => ({ ok: p.ok + (ok ? 1 : 0), no: p.no + (ok ? 0 : 1), streak: ok ? p.streak + 1 : 0 }));
  }, []);
  const markG = useCallback((id, ok) => {
    setGsrs(p => { const c = p[id] || { lv: 0, nx: Date.now(), wr: 0, ok: 0 }; const nl = ok ? Math.min(c.lv + 1, SRS_IV.length - 1) : Math.max(0, c.lv - 2); return { ...p, [id]: { lv: nl, nx: Date.now() + SRS_IV[nl] * 864e5, wr: c.wr + (ok ? 0 : 1), ok: c.ok + (ok ? 1 : 0) } }; });
    setStats(p => ({ ok: p.ok + (ok ? 1 : 0), no: p.no + (ok ? 0 : 1), streak: ok ? p.streak + 1 : 0 }));
  }, []);

  const totalWL = words.filter(w => srs[w.id]?.lv >= 1).length;
  const totalGL = grammar.filter(g => gsrs[g.id]?.lv >= 1).length;
  const dueW = words.filter(w => srs[w.id]?.nx <= Date.now());
  const wrongW = words.filter(w => srs[w.id]?.wr > 0).sort((a, b) => srs[b.id].wr - srs[a.id].wr);

  // Word Quiz
  const startWQ = useCallback(pool => {
    const items = shuffle(pool).slice(0, 20);
    const qs = items.map((w, i) => {
      if (i % 5 === 4) return { word: w, type: "typing", direction: "cn2kr" };
      const dir = Math.random() > .5 ? "kr2cn" : "cn2kr";
      return { word: w, type: "choice", direction: dir, options: shuffle([w, ...shuffle(words.filter(x => x.id !== w.id)).slice(0, 3)]) };
    });
    setQuiz({ qs, cur: 0, ans: null, typed: "", show: false, results: [] }); setGQuiz(null); setView("quiz");
  }, [words]);

  // Grammar Quiz
  const startGQ = useCallback(gItems => {
    const allQs = [];
    gItems.forEach(g => { g.quiz.forEach(q => { allQs.push({ ...q, gId: g.id, pattern: g.pattern }); }); });
    setGQuiz({ qs: shuffle(allQs).slice(0, 15), cur: 0, ans: null, typed: "", show: false, results: [] }); setQuiz(null); setView("gquiz");
  }, []);

  const wPick = (opt) => { if (quiz.ans !== null) return; const q = quiz.qs[quiz.cur]; const ok = opt.id === q.word.id; markW(q.word.id, ok); if (!ok) speak(q.word.kr); setQuiz(p => ({ ...p, ans: opt.id, show: true, results: [...p.results, { word: q.word, correct: ok }] })); };
  const wType = () => { const q = quiz.qs[quiz.cur]; const ok = quiz.typed.trim() === q.word.kr; markW(q.word.id, ok); speak(q.word.kr); setQuiz(p => ({ ...p, ans: ok ? q.word.id : -1, show: true, results: [...p.results, { word: q.word, correct: ok }] })); };
  const wNext = () => { const n = quiz.cur + 1; if (n >= quiz.qs.length) setView("wresult"); else setQuiz(p => ({ ...p, cur: n, ans: null, typed: "", show: false })); };
  const gAns = (answer) => { if (gQuiz.ans !== null) return; const q = gQuiz.qs[gQuiz.cur]; const correctVal = q.type === "errcorrect" ? q.correctFix : q.answer; const ok = answer === correctVal; markG(q.gId, ok); setGQuiz(p => ({ ...p, ans: answer, show: true, results: [...p.results, { q, correct: ok }] })); };
  const gNext = () => { const n = gQuiz.cur + 1; if (n >= gQuiz.qs.length) setView("gresult"); else setGQuiz(p => ({ ...p, cur: n, ans: null, typed: "", show: false })); };

  // CSV import
  const handleImport = useCallback(e => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target.result; const lines = text.trim().split('\n');
        const first = lines[0].toLowerCase();
        const hasH = first.includes('kr') || first.includes('korean') || first.includes('한');
        const dLines = hasH ? lines.slice(1) : lines;
        const delim = dLines[0]?.includes('\t') ? '\t' : dLines[0]?.includes('|') ? '|' : ',';
        const maxId = Math.max(0, ...words.map(w => w.id)); let added = 0;
        const exist = new Set(words.map(w => w.kr)); const nw = []; const ns = { ...srs }; const now = Date.now();
        dLines.forEach(line => {
          const parts = line.split(delim).map(s => s.trim().replace(/^["']|["']$/g, ''));
          if (parts.length < 2) return; const [kr, cn, rom = "", ts = "1", ls = "1"] = parts;
          if (!kr || !cn || exist.has(kr)) return; exist.add(kr);
          const id = maxId + added + 1; nw.push({ id, kr, cn, rom, tier: +ts || 1, lesson: +ls || 1 });
          ns[id] = { lv: 0, nx: now, wr: 0, ok: 0 }; added++;
        });
        if (added > 0) { const merged = [...words, ...nw]; setWords(merged); setSrs(ns); sSet(K_W, merged); setImportMsg(`✅ 导入 ${added} 词！共 ${merged.length}`); }
        else setImportMsg("没有新词");
      } catch (err) { setImportMsg("❌ " + err.message); }
      if (fileRef.current) fileRef.current.value = "";
    }; reader.readAsText(file);
  }, [words, srs]);

  if (loading) return (<div style={S.root}><div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", color: "#A09080", fontSize: 18 }}>불러오는 중...</div></div>);

  // ═══════ RESULT SCREENS ═══════
  if (view === "wresult" && quiz) {
    const okN = quiz.results.filter(r => r.correct).length;
    const bad = quiz.results.filter(r => !r.correct);
    const tc = (cT > 0 && TIERS[cT]) ? TIERS[cT].color : "#E8985E";
    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ textAlign: "center", padding: "36px 0 16px" }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>{okN === quiz.results.length ? "🎉" : "👏"}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "#3D3229" }}>{okN}/{quiz.results.length}</div>
          <div style={{ marginTop: 16 }}><Bar pct={okN / quiz.results.length * 100} color={tc} h={6} /></div>
        </div>
        {bad.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13, color: "#A09080", fontWeight: 600, marginBottom: 8 }}>需要加强</div>
            {bad.map((r, i) => (<div key={i} style={S.li}><div style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ fontWeight: 700, fontFamily: KRF }}>{r.word.kr}</span><Spk text={r.word.kr} sz={14} /></div><span style={{ color: "#888", fontSize: 14 }}>{r.word.cn}</span></div>))}
          </div>
        )}
        <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
          <button style={{ ...S.btn, ...S.soft, flex: 1 }} onClick={() => setView("map")}>返回地图</button>
          <button style={{ ...S.btn, flex: 1, background: tc, color: "#fff" }} onClick={() => startWQ(wFor(cT, cL))}>再练一次</button>
        </div>
      </div></div>
    );
  }

  if (view === "gresult" && gQuiz) {
    const okN = gQuiz.results.filter(r => r.correct).length;
    const bad = gQuiz.results.filter(r => !r.correct);
    const tc = "#B07EB0";
    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ textAlign: "center", padding: "36px 0 16px" }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>{okN === gQuiz.results.length ? "🎉" : "👏"}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "#3D3229" }}>{okN}/{gQuiz.results.length}</div>
          <div style={{ marginTop: 16 }}><Bar pct={okN / gQuiz.results.length * 100} color={tc} h={6} /></div>
        </div>
        {bad.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13, color: "#A09080", fontWeight: 600, marginBottom: 8 }}>需要复习</div>
            {bad.map((r, i) => (<div key={i} style={S.li}><span style={{ fontWeight: 700, color: "#B07EB0" }}>{r.q.pattern}</span><span style={{ color: "#888", fontSize: 13 }}>{r.q.answer}</span></div>))}
          </div>
        )}
        <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
          <button style={{ ...S.btn, ...S.soft, flex: 1 }} onClick={() => setView("map")}>返回地图</button>
          <button style={{ ...S.btn, flex: 1, background: tc, color: "#fff" }} onClick={() => startGQ(gFor(cT, cL))}>再练一次</button>
        </div>
      </div></div>
    );
  }

  // ═══════ WORD QUIZ ═══════
  if (view === "quiz" && quiz) {
    const q = quiz.qs[quiz.cur];
    const tc = (cT > 0 && TIERS[cT]) ? TIERS[cT].color : "#E8985E";
    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => setView("map")}>← 退出</button>
          <span style={{ fontSize: 13, color: "#A09080", fontWeight: 600 }}>{quiz.cur + 1}/{quiz.qs.length}</span>
        </div>
        <div style={{ marginBottom: 18 }}><Bar pct={(quiz.cur + 1) / quiz.qs.length * 100} color={tc} /></div>
        <div style={S.card}>
          {q.type === "typing" ? (
            <><div style={{ fontSize: 13, color: "#A09080", marginBottom: 8 }}>请输入韩语</div><div style={{ fontSize: 26, fontWeight: 700, color: "#3D3229" }}>{q.word.cn}</div></>
          ) : q.direction === "kr2cn" ? (
            <><div style={{ fontSize: 13, color: "#A09080", marginBottom: 8 }}>这个词的意思？</div><div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center" }}><span style={{ fontSize: 30, fontWeight: 700, fontFamily: KRF }}>{q.word.kr}</span><Spk text={q.word.kr} sz={20} /></div><div style={{ fontSize: 12, color: "#c0b8ae", marginTop: 4 }}>{q.word.rom}</div></>
          ) : (
            <><div style={{ fontSize: 13, color: "#A09080", marginBottom: 8 }}>选择对应韩语</div><div style={{ fontSize: 26, fontWeight: 700, color: "#3D3229" }}>{q.word.cn}</div></>
          )}
        </div>
        <div style={{ marginTop: 16 }}>
          {q.type === "typing" ? (
            <>
              <input value={quiz.typed} onChange={e => setQuiz(p => ({ ...p, typed: e.target.value }))} onKeyDown={e => { if (e.key === "Enter" && !quiz.show && quiz.typed.trim()) wType(); if (e.key === "Enter" && quiz.show) wNext(); }} disabled={quiz.show} placeholder="韩语输入..." style={S.input} autoFocus />
              {!quiz.show ? (
                <button style={{ ...S.btn, width: "100%", marginTop: 10, background: tc, color: "#fff" }} onClick={wType} disabled={!quiz.typed.trim()}>确认</button>
              ) : (
                <>
                  <div style={{ marginTop: 12, padding: "12px 16px", borderRadius: 14, background: quiz.ans === q.word.id ? "#E8F5E9" : "#FFF0F0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div><div style={{ fontSize: 13, fontWeight: 700, color: quiz.ans === q.word.id ? "#2E7D32" : "#C62828" }}>{quiz.ans === q.word.id ? "✓ 正确！" : "✗ 答案："}</div>{quiz.ans !== q.word.id && <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2, fontFamily: KRF }}>{q.word.kr}</div>}</div>
                    <Spk text={q.word.kr} />
                  </div>
                  <button style={{ ...S.btn, width: "100%", marginTop: 10, background: tc, color: "#fff" }} onClick={wNext}>下一题 →</button>
                </>
              )}
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {q.options.map(o => {
                const isOk = o.id === q.word.id; const isMy = quiz.ans === o.id;
                let bg = "#FFFAF3", bd = "2px solid #E8E4DF";
                if (quiz.show) { if (isOk) { bg = "#E8F5E9"; bd = "2px solid #66BB6A"; } else if (isMy) { bg = "#FFF0F0"; bd = "2px solid #EF5350"; } }
                return (
                  <button key={o.id} onClick={() => wPick(o)} disabled={quiz.show} style={{ ...S.optBtn, background: bg, border: bd }}>
                    <span style={{ fontSize: 16, fontFamily: q.direction === "kr2cn" ? "inherit" : KRF }}>{q.direction === "kr2cn" ? o.cn : o.kr}</span>
                    {quiz.show && isOk && <span style={{ color: "#66BB6A", fontWeight: 800 }}>✓</span>}
                    {quiz.show && isMy && !isOk && <span style={{ color: "#EF5350", fontWeight: 800 }}>✗</span>}
                  </button>
                );
              })}
              {quiz.show && <button style={{ ...S.btn, marginTop: 6, background: tc, color: "#fff" }} onClick={wNext}>下一题 →</button>}
            </div>
          )}
        </div>
      </div></div>
    );
  }

  // ═══════ GRAMMAR QUIZ ═══════
  if (view === "gquiz" && gQuiz) {
    const q = gQuiz.qs[gQuiz.cur];
    const tc = "#B07EB0";
    const GTYPE = { fill: "填空", conjugate: "活用", translate: "翻译", errcorrect: "纠错", grammarid: "识别", assembly: "组装" };
    const hasOptions = ((q.type === "fill" || q.type === "translate" || q.type === "grammarid") && q.options) || (q.type === "errcorrect" && q.fixOptions);
    const displayOptions = q.type === "errcorrect" ? q.fixOptions : q.options;
    const correctAnswer = q.type === "errcorrect" ? q.correctFix : q.answer;

    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => setView("map")}>← 退出</button>
          <span style={{ fontSize: 13, color: "#A09080", fontWeight: 600 }}>{gQuiz.cur + 1}/{gQuiz.qs.length}</span>
        </div>
        <div style={{ marginBottom: 18 }}><Bar pct={(gQuiz.cur + 1) / gQuiz.qs.length * 100} color={tc} /></div>
        <div style={S.card}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
            <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 12, background: "#F0EBE4", color: "#888" }}>{GTYPE[q.type] || q.type}</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#B07EB0" }}>{q.pattern}</span>
          </div>
          {q.type === "fill" && <div style={{ fontSize: 18, fontFamily: KRF, color: "#3D3229", lineHeight: 1.6 }}>{q.sentence.replace("___", "______")}</div>}
          {q.type === "conjugate" && <div><div style={{ fontSize: 14, color: "#A09080", marginBottom: 4 }}>请活用变形</div><div style={{ fontSize: 22, fontWeight: 700, color: "#3D3229" }}>{q.base} + {q.grammar}</div></div>}
          {q.type === "translate" && <div><div style={{ fontSize: 14, color: "#A09080", marginBottom: 4 }}>选择正确翻译</div><div style={{ fontSize: 18, color: "#3D3229" }}>{q.cn}</div></div>}
          {q.type === "errcorrect" && (
            <div>
              <div style={{ fontSize: 14, color: "#A09080", marginBottom: 8 }}>点击选择正确替换</div>
              <div style={{ fontSize: 18, fontFamily: KRF, color: "#3D3229", lineHeight: 1.8 }}>
                {q.wrong.split(q.errPart).map((part, i, arr) => (
                  <span key={i}>
                    {part}
                    {i < arr.length - 1 && (
                      <span style={{ background: "#FFEBEE", color: "#C62828", padding: "2px 8px", borderRadius: 8, border: "1.5px solid #EF9A9A", fontWeight: 700 }}>{q.errPart}</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
          {q.type === "assembly" && <div><div style={{ fontSize: 14, color: "#A09080", marginBottom: 4 }}>排列成正确句子</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>{q.blocks.map((b, i) => <span key={i} style={{ padding: "6px 12px", background: "#F0EBE4", borderRadius: 10, fontSize: 14, fontFamily: KRF }}>{b}</span>)}</div></div>}
        </div>

        <div style={{ marginTop: 16 }}>
          {hasOptions ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {displayOptions.map((o, i) => {
                const isOk = o === correctAnswer; const isMy = gQuiz.ans === o;
                let bg = "#FFFAF3", bd = "2px solid #E8E4DF";
                if (gQuiz.show) { if (isOk) { bg = "#E8F5E9"; bd = "2px solid #66BB6A"; } else if (isMy && !isOk) { bg = "#FFF0F0"; bd = "2px solid #EF5350"; } }
                return (
                  <button key={i} onClick={() => gAns(o)} disabled={gQuiz.show} style={{ ...S.optBtn, background: bg, border: bd }}>
                    <span style={{ fontSize: 15, fontFamily: KRF }}>{q.type === "errcorrect" ? q.wrong.replace(q.errPart, o) : o}</span>
                    {gQuiz.show && isOk && <span style={{ color: "#66BB6A", fontWeight: 800 }}>✓</span>}
                    {gQuiz.show && isMy && !isOk && <span style={{ color: "#EF5350", fontWeight: 800 }}>✗</span>}
                  </button>
                );
              })}
              {gQuiz.show && q.hint && q.type === "errcorrect" && (
                <div style={{ padding: "8px 14px", borderRadius: 10, background: "#FFF8E1", fontSize: 13, color: "#888" }}>💡 {q.hint}</div>
              )}
              {gQuiz.show && <button style={{ ...S.btn, marginTop: 6, background: tc, color: "#fff" }} onClick={gNext}>下一题 →</button>}
            </div>
          ) : (
            <>
              <input value={gQuiz.typed} onChange={e => setGQuiz(p => ({ ...p, typed: e.target.value }))}
                onKeyDown={e => { if (e.key === "Enter" && !gQuiz.show && gQuiz.typed.trim()) gAns(gQuiz.typed.trim()); if (e.key === "Enter" && gQuiz.show) gNext(); }}
                disabled={gQuiz.show} placeholder="输入答案..." style={S.input} autoFocus />
              {!gQuiz.show ? (
                <button style={{ ...S.btn, width: "100%", marginTop: 10, background: tc, color: "#fff" }} onClick={() => gAns(gQuiz.typed.trim())} disabled={!gQuiz.typed.trim()}>确认</button>
              ) : (
                <>
                  <div style={{ marginTop: 12, padding: "12px 16px", borderRadius: 14, background: gQuiz.ans === q.answer ? "#E8F5E9" : "#FFF0F0" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: gQuiz.ans === q.answer ? "#2E7D32" : "#C62828" }}>{gQuiz.ans === q.answer ? "✓ 正确！" : "✗ 正确答案："}</div>
                    {gQuiz.ans !== q.answer && <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4, fontFamily: KRF }}>{q.answer}</div>}
                    {q.hint && gQuiz.ans !== q.answer && <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>💡 {q.hint}</div>}
                  </div>
                  <button style={{ ...S.btn, width: "100%", marginTop: 10, background: tc, color: "#fff" }} onClick={gNext}>下一题 →</button>
                </>
              )}
            </>
          )}
        </div>
      </div></div>
    );
  }

  // ═══════ WRONG BOOK ═══════
  if (view === "wrong") {
    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => setView("map")}>← 返回</button>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#3D3229" }}>📕 错题本</span>
          <div style={{ width: 50 }} />
        </div>
        {wrongW.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "#A09080" }}><div style={{ fontSize: 48, marginBottom: 12 }}>🎯</div>没有错题！</div>
        ) : (
          <>
            {wrongW.length >= 3 && <button style={{ ...S.btn, width: "100%", background: "#E8985E", color: "#fff", marginBottom: 16 }} onClick={() => { setCT(0); startWQ(wrongW.slice(0, 20)); }}>专项复习 ({Math.min(wrongW.length, 20)}题)</button>}
            {wrongW.map(w => (
              <div key={w.id} style={S.li}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 700, fontFamily: KRF }}>{w.kr}</span><Spk text={w.kr} sz={14} />
                  <span style={{ color: "#888", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.cn}</span>
                </div>
                <span style={{ fontSize: 12, color: "#EF5350", fontWeight: 700, flexShrink: 0 }}>✗{srs[w.id]?.wr}</span>
              </div>
            ))}
          </>
        )}
      </div></div>
    );
  }

  // ═══════ LESSON DETAIL ═══════
  if (view === "lesson") {
    const ws = wFor(cT, cL);
    const gs = gFor(cT, cL);
    const tc = TIERS[cT]?.color || "#888";
    const wp = wpct(cT, cL);
    const gp = gpct(cT, cL);
    const ul = isOpen(cT, cL);
    const hasG = gs.length > 0;
    const curTab = hasG ? tab : "words";

    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => setView("map")}>← 返回</button>
          <span style={{ fontSize: 13, color: tc, fontWeight: 600 }}>{TIERS[cT]?.label || ("T" + cT)}</span>
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#3D3229", margin: "4px 0 12px" }}>{LNAMES[cT]?.[cL] || ("第" + cL + "课")}</h2>

        {hasG && (
          <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "#F0EBE4", borderRadius: 12, padding: 3 }}>
            {[["words", "📘 单词 (" + ws.length + ")"], ["grammar", "📗 语法 (" + gs.length + ")"]].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} style={{ flex: 1, padding: "8px 0", borderRadius: 10, border: "none", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", background: curTab === k ? "#fff" : "transparent", color: curTab === k ? "#3D3229" : "#A09080", boxShadow: curTab === k ? "0 1px 4px rgba(0,0,0,.06)" : "none", transition: "all .15s" }}>{label}</button>
            ))}
          </div>
        )}

        {curTab === "words" ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ flex: 1 }}><Bar pct={wp} color={tc} /></div>
              <span style={{ fontSize: 13, color: tc, fontWeight: 700 }}>{Math.round(wp)}%</span>
            </div>
            <button style={{ ...S.btn, width: "100%", background: ul ? tc : "#D0C8BE", color: "#fff", marginBottom: 16, fontSize: 16 }} onClick={() => startWQ(ws)} disabled={!ul || !ws.length}>
              {ul ? "单词练习 ✏️" : "🔒 完成上一课"}
            </button>
            {ws.map(w => {
              const lv = srs[w.id]?.lv || 0;
              return (
                <div key={w.id} style={{ ...S.li, opacity: ul ? 1 : .45 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 700, fontSize: 16, fontFamily: KRF, flexShrink: 0 }}>{w.kr}</span>
                    <Spk text={w.kr} sz={14} />
                    <span style={{ color: "#888", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.cn}</span>
                  </div>
                  <SrsDots lv={lv} color={tc} />
                </div>
              );
            })}
          </>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ flex: 1 }}><Bar pct={gp} color="#B07EB0" /></div>
              <span style={{ fontSize: 13, color: "#B07EB0", fontWeight: 700 }}>{Math.round(gp)}%</span>
            </div>
            <button style={{ ...S.btn, width: "100%", background: ul ? "#B07EB0" : "#D0C8BE", color: "#fff", marginBottom: 16, fontSize: 16 }} onClick={() => startGQ(gs)} disabled={!ul || !gs.length}>
              {ul ? "语法练习 📗" : "🔒 完成上一课"}
            </button>
            {gs.map(g => {
              const lv = gsrs[g.id]?.lv || 0;
              return (
                <div key={g.id} style={{ ...S.li, opacity: ul ? 1 : .45 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 16, color: "#B07EB0" }}>{g.pattern}</span>
                      <span style={{ fontSize: 13, color: "#888" }}>{g.meaning}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#bbb", marginTop: 2 }}>{g.formation}</div>
                    {g.examples.slice(0, 1).map((ex, i) => (
                      <div key={i} style={{ fontSize: 12, color: "#999", marginTop: 3 }}>
                        <span style={{ fontFamily: KRF }}>{ex.kr}</span> → {ex.cn}
                      </div>
                    ))}
                  </div>
                  <SrsDots lv={lv} color="#B07EB0" />
                </div>
              );
            })}
          </>
        )}
      </div></div>
    );
  }

  // ═══════ IMPORT ═══════
  if (view === "import") {
    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => { setView("map"); setImportMsg(""); }}>← 返回</button>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#3D3229" }}>📥 导入词库</span>
          <div style={{ width: 50 }} />
        </div>
        <div style={S.card}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#3D3229", marginBottom: 12 }}>CSV / TSV / 管道分隔</div>
          <div style={{ fontSize: 13, color: "#888", lineHeight: 1.6, marginBottom: 16 }}>
            格式：<code style={{ background: "#F5F0EA", padding: "2px 6px", borderRadius: 4, fontSize: 12 }}>韩语,中文,罗马音,级别,课号</code>
          </div>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt" onChange={handleImport} style={{ width: "100%", padding: 12, border: "2px dashed #D0C8BE", borderRadius: 14, background: "#FFFAF3", fontSize: 14, boxSizing: "border-box" }} />
          {importMsg && <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 12, background: importMsg.startsWith("✅") ? "#E8F5E9" : "#FFF0F0", fontSize: 14 }}>{importMsg}</div>}
        </div>
        <div style={{ ...S.card, marginTop: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#3D3229", marginBottom: 8 }}>当前数据</div>
          <div style={{ fontSize: 13, color: "#888" }}>单词 {words.length} · 语法 {grammar.length} 条</div>
        </div>
      </div></div>
    );
  }

  // ═══════ GRAMMAR HANDBOOK ═══════
  if (view === "gbook") {
    const byTier = {};
    grammar.forEach(g => {
      if (!byTier[g.tier]) byTier[g.tier] = {};
      if (!byTier[g.tier][g.lesson]) byTier[g.tier][g.lesson] = [];
      byTier[g.tier][g.lesson].push(g);
    });
    const tiers = Object.keys(byTier).map(Number).sort((a, b) => a - b);

    return (
      <div style={S.root}><div style={S.pg}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <button style={S.back} onClick={() => setView("map")}>← 返回</button>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#3D3229" }}>📗 语法手册</span>
          <div style={{ width: 50 }} />
        </div>
        <div style={{ fontSize: 13, color: "#A09080", marginBottom: 16 }}>共 {grammar.length} 个语法点 · 已掌握 {totalGL}</div>

        {tiers.map(t => {
          const tier = TIERS[t] || { label: "T" + t, color: "#888" };
          const lessons = Object.keys(byTier[t]).map(Number).sort((a, b) => a - b);
          return (
            <div key={t} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: tier.color, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 12, fontFamily: "'Quicksand', sans-serif" }}>T{t}</div>
                <span style={{ fontSize: 15, fontWeight: 700, color: "#3D3229" }}>{tier.label}</span>
              </div>
              {lessons.map(l => {
                const items = byTier[t][l];
                const lname = LNAMES[t]?.[l] || ("第" + l + "课");
                return (
                  <div key={l} style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 12, color: "#A09080", fontWeight: 600, marginBottom: 6, paddingLeft: 4 }}>{lname}</div>
                    {items.map(g => {
                      const lv = gsrs[g.id]?.lv || 0;
                      const expanded = false;
                      return (
                        <div key={g.id} style={{ background: "#fff", borderRadius: 14, padding: "14px 16px", marginBottom: 6, boxShadow: "0 1px 4px rgba(0,0,0,.03)" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ fontSize: 17, fontWeight: 700, color: "#B07EB0" }}>{g.pattern}</span>
                                <span style={{ fontSize: 13, color: "#666" }}>{g.meaning}</span>
                              </div>
                              <div style={{ fontSize: 12, color: "#bbb", marginTop: 3 }}>{g.formation}</div>
                            </div>
                            <SrsDots lv={lv} color="#B07EB0" />
                          </div>
                          <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #F0EBE4" }}>
                            {g.examples.map((ex, i) => (
                              <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                <span style={{ fontSize: 14, fontFamily: KRF, color: "#3D3229" }}>{ex.kr}</span>
                                <Spk text={ex.kr} sz={13} />
                                <span style={{ fontSize: 12, color: "#999" }}>{ex.cn}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div></div>
    );
  }

  // ═══════════════ MAP ═══════════════
  const allTiers = [...new Set([...words.map(w => w.tier), ...grammar.map(g => g.tier)])].sort((a, b) => a - b);

  return (
    <div style={S.root}>
      <div style={S.pg}>
        <div style={{ padding: "20px 0 4px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 23, fontWeight: 800, color: "#3D3229", fontFamily: "'Quicksand', sans-serif", letterSpacing: -.3 }}>한국어 단어장</h1>
            <div style={{ fontSize: 12, color: "#A09080", marginTop: 3 }}>单词 {totalWL}/{words.length} · 语法 {totalGL}/{grammar.length}</div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button style={{ ...S.pill, background: "#FFF", boxShadow: "0 1px 6px rgba(0,0,0,.06)" }} onClick={() => setView("gbook")}>📗</button>
            <button style={{ ...S.pill, background: "#FFF", boxShadow: "0 1px 6px rgba(0,0,0,.06)" }} onClick={() => setView("wrong")}>📕 {wrongW.length}</button>
            <button style={{ ...S.pill, background: "#FFF", boxShadow: "0 1px 6px rgba(0,0,0,.06)" }} onClick={() => setView("import")}>📥</button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, margin: "14px 0" }}>
          {[{ n: stats.ok, l: "答对", c: "#7EB09B" }, { n: stats.streak, l: "连对", c: "#E8985E" }, { n: dueW.length, l: "待复习", c: "#5B8FB9" }].map((s, i) => (
            <div key={i} style={{ flex: 1, background: "#fff", borderRadius: 14, padding: "12px 8px", textAlign: "center", boxShadow: "0 1px 6px rgba(0,0,0,.03)" }}>
              <div style={{ fontSize: 21, fontWeight: 800, color: s.c }}>{s.n}</div>
              <div style={{ fontSize: 11, color: "#A09080", marginTop: 2 }}>{s.l}</div>
            </div>
          ))}
        </div>

        {dueW.length >= 3 && (
          <button style={{ ...S.btn, width: "100%", background: "linear-gradient(135deg,#E8985E,#F0B07A)", color: "#fff", marginBottom: 16, fontSize: 15, padding: "14px" }} onClick={() => { setCT(0); startWQ(dueW); }}>
            复习到期单词 ({dueW.length}) 🔁
          </button>
        )}

        {allTiers.map(t => {
          const tier = TIERS[t] || { label: "T" + t, sub: "", color: "#888" };
          const lessons = lessonsOf(t);
          if (!lessons.length) return null;
          const tw = words.filter(w => w.tier === t);
          const tl = tw.filter(w => srs[w.id]?.lv >= 1).length;
          const tg = grammar.filter(g => g.tier === t);

          return (
            <div key={t} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: tier.color, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 14, fontFamily: "'Quicksand', sans-serif", flexShrink: 0 }}>T{t}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#3D3229" }}>{tier.label}</div>
                  <div style={{ fontSize: 11, color: "#A09080" }}>
                    {tier.sub} · {tl}/{tw.length}词
                    {tg.length > 0 && (" · " + tg.filter(g => gsrs[g.id]?.lv >= 1).length + "/" + tg.length + "语法")}
                  </div>
                </div>
                <div style={{ width: 48 }}><Bar pct={tw.length ? tl / tw.length * 100 : 0} color={tier.color} /></div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {lessons.map(l => {
                  const ul = isOpen(t, l);
                  const p = wpct(t, l);
                  const ws = wFor(t, l);
                  const gs = gFor(t, l);
                  const name = LNAMES[t]?.[l] || ("第" + l + "课");
                  return (
                    <button key={l} disabled={!ul} onClick={() => { setCT(t); setCL(l); setTab("words"); setView("lesson"); }}
                      style={{ position: "relative", padding: "14px 12px", borderRadius: 16, border: "none", background: ul ? "#fff" : "#F5F0EA", boxShadow: ul ? "0 2px 10px rgba(0,0,0,.04)" : "none", cursor: ul ? "pointer" : "default", opacity: ul ? 1 : .4, textAlign: "left" }}>
                      <div style={{ position: "absolute", top: 10, right: 10 }}>
                        {!ul ? <span style={{ fontSize: 11 }}>🔒</span> : <StatusDot pct={p} color={tier.color} />}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: ul ? "#3D3229" : "#A09080", marginBottom: 3, paddingRight: 18, lineHeight: 1.3 }}>{name}</div>
                      <div style={{ fontSize: 11, color: "#A09080" }}>
                        {ws.length}词{gs.length > 0 && (<span style={{ color: "#B07EB0" }}> · {gs.length}语法</span>)}
                      </div>
                      {ul && <div style={{ marginTop: 8 }}><Bar pct={p} color={tier.color} h={3} /></div>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div style={{ textAlign: "center", padding: "20px 0", fontSize: 11, color: "#ccc", lineHeight: 1.5 }}>
          📥 导入 CSV 扩充词库 · 75% 解锁下一课
        </div>
      </div>
    </div>
  );
}

const S = {
  root: { minHeight: "100vh", background: "linear-gradient(180deg,#FFF9F0 0%,#F5EDE3 100%)", fontFamily: "'Quicksand','Noto Sans KR',-apple-system,sans-serif" },
  pg: { maxWidth: 440, margin: "0 auto", padding: "0 18px 40px" },
  btn: { padding: "13px 22px", borderRadius: 14, fontSize: 15, fontWeight: 700, border: "none", cursor: "pointer", fontFamily: "inherit", transition: "all .12s" },
  soft: { background: "#F0EBE4", color: "#3D3229" },
  back: { background: "none", border: "none", fontSize: 14, color: "#5B8FB9", cursor: "pointer", padding: "4px 6px", fontFamily: "inherit", fontWeight: 700 },
  pill: { padding: "6px 14px", borderRadius: 20, border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
  li: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 14px", background: "#fff", borderRadius: 12, marginBottom: 5, boxShadow: "0 1px 3px rgba(0,0,0,.03)" },
  card: { background: "#fff", borderRadius: 22, padding: "24px 20px", boxShadow: "0 2px 16px rgba(0,0,0,.05)" },
  input: { width: "100%", padding: "14px 18px", fontSize: 20, borderRadius: 14, border: "2px solid #E8E4DF", background: "#fff", outline: "none", fontFamily: KRF, boxSizing: "border-box", textAlign: "center" },
  optBtn: { padding: "14px 18px", borderRadius: 14, cursor: "pointer", fontSize: 15, textAlign: "left", display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "inherit", transition: "all .1s" },
};
