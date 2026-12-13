(function () {
  `use strict`;

  window.APP_DATA_TICKETS = [
    {
      id: `bank-payments`, title: `Банк — массово не проходят платежи`, priority: `Критический сервис`,
      summary: `ИТ-директор сообщает, что клиенты не могут оплатить покупки. Сохраняй спокойствие, выясни масштаб и проверь линк CE–PE.`,
      stage1: {
        prompt: `ИТ-директор банка сообщает о массовом влиянии. Как начать звонок?`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין את חומרת ההשפעה. אני נשאר איתך, בודק את היקף התקלה ואתחיל בבדיקת הקישור. מתי התחילה הבעיה?</span>`, correct: true, feedback: `Правильно: признаёшь влияние, берёшь ведение ситуации и задаёшь уточняющий вопрос.` },
          { text: `<span dir="rtl" lang="he">אני מתחיל בבדיקת הקישור אצלנו. תוכלו במקביל לבדוק אם כל שערי התשלום מושפעים? אחזור כשאקבל ממצא.</span>`, correct: false, feedback: `Звучит разумно, но сначала сузь масштаб влияния самостоятельно и назови конкретное время следующего обновления.` },
          { text: `<span dir="rtl" lang="he">אני מעביר את האירוע מיד לצוות התשתיות, והם יחזרו אליכם כשימצאו את הסיבה.</span>`, correct: false, feedback: `Ранняя передача без зафиксированных симптомов и времени следующего контакта ухудшает координацию.` }
        ]
      },
      stage2: {
        prompt: `Какой вывод даст быстрый обзор состояния и адресации всех интерфейсов CE перед сравнением с PE?`,
        commands: [
          { label: `Проверить состояние интерфейсов CE–PE`, command: `show ip interface brief`, correct: true, output: `CE-HAIFA# show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0      10.44.8.2       YES NVRAM  up                    up
GigabitEthernet0/1      172.20.1.2      YES NVRAM  up                    up`, finding: `Интерфейс CE локально поднят. Сопоставь это с проверкой на PE и текущими симптомами; одного статуса CE недостаточно, чтобы исключить проблему провайдерского сегмента.` },
          { label: `Проверить конкретный интерфейс и его счётчики`, command: `show interfaces GigabitEthernet0/0`, correct: false, output: `GigabitEthernet0/0 is up, line protocol is up
  Hardware is Gigabit Ethernet, address is 00aa.0101.0001
  5 minute input rate 820000 bits/sec, 640 packets/sec
  3 input errors, 1 CRC, 0 frame, 0 overrun`, finding: `Это полезная детальная проверка одного порта, но вопрос просит общий обзор всех интерфейсов и их адресации.` },
          { label: `Проверить наличие клиентского маршрута`, command: `show ip route vrf CORP 10.60.20.0`, correct: false, output: `Routing Table: CORP
Routing entry for 10.60.20.0/24
  Known via "bgp 65010", distance 200, metric 0
  * 10.44.8.1, via GigabitEthernet0/0`, finding: `Маршрут показывает путь в VRF, но перед этим запросом нужно подтвердить состояние и адресацию интерфейсов CE.` }
        ],
        cause: `Учебная локализация: интерфейс CE выглядит рабочим. Требуется проверить соответствующий интерфейс и маршрут на PE, охват затронутого сервиса и эскалировать в команду, отвечающую за транспорт, если сбой подтверждается. Не делай вывод о причине только по одному выводу.`
      },
      diagnosis: {
        prompt: `Вывод показывает CE up/up. Какой вывод и следующий шаг обоснованы?`,
        choices: [
          { text: `Локальные интерфейсы CE подняты; нужно сопоставить PE-сторону и маршрут, затем проверить охват и путь к платёжному сервису.`, correct: true, feedback: `Это подтверждает только состояние показанных интерфейсов CE. Проверка PE, маршрута и масштаба отделит транспортную проблему от сбоя сервиса.` },
          { text: `Линк CE–PE полностью исправен, поэтому проблема точно на сервере банка.`, correct: false, feedback: `Статус CE не показывает состояние удалённого конца и прохождение трафика.` },
          { text: `Массовое влияние доказывает аварию ядра MPLS; сразу объявим причину и время восстановления.`, correct: false, feedback: `Масштаб повышает приоритет, но не доказывает конкретную первопричину или срок восстановления.` }
        ]
      },
      stage4: {
        prompt: `Выбери апдейт ИТ-директору: статус, следующий шаг и точное время обратной связи.`,
        choices: [
          { text: `<span dir="rtl" lang="he">בדיקת הממשק ב־<span dir="ltr" style="unicode-bidi: isolate;">CE</span> הושלמה והוא פעיל. אני בודק כעת את הצד המקביל ואת המסלול, ואחזור אליך בשעה 14:15, גם אם עדיין נבדוק.</span>`, correct: true, feedback: `Хорошо: сообщает проверенный факт, следующий шаг и точное время обновления.` },
          { text: `<span dir="rtl" lang="he">הכול כמעט הסתדר. אין צורך שאחזור אליך, תבדוק שוב בעוד שעה.</span>`, correct: false, feedback: `Статус не подтверждён, а время и ответственность не обозначены.` },
          { text: `<span dir="rtl" lang="he">הממשקים ב־<span dir="ltr" style="unicode-bidi: isolate;">CE</span> פעילים ואני בודק כעת את הצד המקביל ואת המסלול. אחזור אליך אחרי שאקבל תשובה מהצוות.</span>`, correct: false, feedback: `Содержание и следующий шаг звучат разумно, но нет конкретного времени следующего контакта.` }
        ]
      }
    },
    {
      id: `business-install`, title: `Инсталляция бизнес-линка с техником`, priority: `Инсталляция`,
      summary: `Техник на площадке подключил новый линк. Скоординируй проверки физического состояния, VLAN tagging и адресации /30.`,
      stage1: {
        prompt: `Техник сообщает, что находится у оборудования клиента и готов к проверке.`,
        choices: [
          { text: `<span dir="rtl" lang="he">שלום, אני מתאם איתך את הבדיקות. נתחיל בבדיקת החיבור והנוריות, ואז נוודא את התיוג ואת כתובות ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span>. האם הציוד מחובר עכשיו?</span>`, correct: true, feedback: `Правильно: координация по шагам и конкретные вопросы.` },
          { text: `<span dir="rtl" lang="he">אם נורית הקישור דולקת, נתחיל בבדיקת כתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> ונמשיך לפי התוצאה.</span>`, correct: false, feedback: `Это правдоподобная последовательность, но сначала нужно подтвердить сам линк на обоих концах и согласовать шаги с техником.` },
          { text: `<span dir="rtl" lang="he">אבדוק את פרטי ההתקנה במערכת ואעדכן אותך כשאמצא את התצורה.</span>`, correct: false, feedback: `Проверка документации полезна, но техник уже на объекте: установи контакт и начни синхронную проверку.` }
        ]
      },
      stage2: {
        prompt: `После подтверждения кабеля и согласованной VLAN проверь IP-интерфейс CE и адресацию point-to-point.`,
        commands: [
          { label: `Состояние и адрес интерфейса CE`, command: `show ip interface brief`, correct: true, output: `CE-BRANCH# show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0      192.0.2.2       YES manual up                    up
GigabitEthernet0/1      unassigned      YES unset   administratively down down`, finding: `Интерфейс доступа up/up и имеет адрес. Для /30 адрес 192.0.2.2 может быть адресом узла; сверь согласованную адресацию и конфигурацию PE.` },
          { label: `Сопоставить разрешённые VLAN на trunk`, command: `show interfaces GigabitEthernet0/0 switchport`, correct: false, output: `Name: Gi0/0
Administrative Mode: trunk
Operational Mode: trunk
Trunking VLANs Enabled: 10,20,30
Native VLAN: 1`, finding: `Эта проверка важна для tagging, но не подтверждает адресацию /30 и состояние L3-интерфейса CE.` },
          { label: `Проверить интерфейсную статистику на физическом порту`, command: `show interfaces GigabitEthernet0/0`, correct: false, output: `GigabitEthernet0/0 is up, line protocol is up
  Full-duplex, 1000Mb/s
  0 input errors, 0 CRC, 0 frame
  0 output errors, 0 interface resets`, finding: `Счётчики помогают подтвердить физический уровень, но не показывают адрес CE и согласование /30 с PE.` }
        ],
        cause: `Локальный интерфейс CE up/up. Сверь /30 с рабочими параметрами подключения: например, у 192.0.2.0/30 сетевой адрес .0, usable .1 и .2, broadcast .3. Убедись, что обе стороны и VLAN совпадают; при неуспехе передай измерения ответственному инженеру.`
      },
      diagnosis: {
        prompt: `CE показывает up/up и адрес. Что ещё нужно подтвердить до объявления инсталляции готовой?`,
        choices: [
          { text: `Считать установку завершённой: up/up означает, что VLAN и адресация на обеих сторонах совпали.`, correct: false, feedback: `Up/up подтверждает состояние интерфейса, но не согласование VLAN, /30 и end-to-end связность.` },
          { text: `Проверить только DHCP, потому что любой CE должен получать адрес автоматически.`, correct: false, feedback: `Для point-to-point /30 адреса часто заданы статически; сначала сверяют согласованный план подключения.` },
          { text: `Сверить tagging и точную /30-пару на CE и PE, затем проверить достижимость согласованного next hop и зафиксировать результат.`, correct: true, feedback: `Так проверяются параметры обеих сторон и связность без предположения, что локальный carrier подтверждает весь сервис.` }
        ]
      },
      stage4: {
        prompt: `Техник подтвердил линк. Выбери корректный финальный апдейт.`,
        choices: [
          { text: `<span dir="rtl" lang="he">הקישור ב־<span dir="ltr" style="unicode-bidi: isolate;">CE</span> פעיל. אני משווה עכשיו את ה־<span dir="ltr" style="unicode-bidi: isolate;">VLAN</span> ואת כתובות ה־<span dir="ltr" style="unicode-bidi: isolate;">/30</span> מול הצד השני. אעדכן אותך בשעה 10:30.</span>`, correct: true, feedback: `Есть статус, следующая проверка и конкретное время.` },
          { text: `<span dir="rtl" lang="he">הקישור הפיזי פעיל. אנחנו משווים את ה־<span dir="ltr" style="unicode-bidi: isolate;">VLAN</span> ואת כתובות ה־<span dir="ltr" style="unicode-bidi: isolate;">/30</span> מול הצד השני, ואעדכן כשהבדיקה תסתיים.</span>`, correct: false, feedback: `Статус и следующий шаг есть, но обещание без точного времени не задаёт понятного ожидания.` },
          { text: `<span dir="rtl" lang="he">הקישור פעיל. כדי לקדם את הבדיקה, השתמשו בכתובת הפנויה הבאה בטווח עד שנשווה את שתי התצורות.</span>`, correct: false, feedback: `Не меняй адресацию до сверки согласованного /30: соседний адрес может быть network, broadcast или адресом другой стороны.` }
        ]
      }
    },
    {
      id: `dns-name`, title: `Сервис отвечает по IP, но не по имени`, priority: `Диагностика ОС`,
      summary: `Пользователь открывает портал по IP-адресу, но hostname не разрешается.`,
      stage1: {
        prompt: `Пользователь сообщает: портал доступен по IP, но по имени не открывается.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין שהגישה לפי שם חשובה. נבדוק יחד את הגדרות ה־<span dir="ltr" style="unicode-bidi: isolate;">DNS</span> ואת התשובה לשם, בלי לשנות הגדרות לפני שנבין את הסיבה. מה שם האתר ומה כתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> שעובדת?</span>`, correct: true, feedback: `Подтверди проблему, собери имя и адрес и проверь DNS последовательно.` },
          { text: `<span dir="rtl" lang="he">נבדוק תחילה את הגדרות ה־<span dir="ltr" style="unicode-bidi: isolate;">DNS</span> במחשב, ואם הן נראות תקינות ננקה את המטמון.</span>`, correct: false, feedback: `Проверка настроек полезна, но очистка кэша до фиксации точного имени и ответа DNS может скрыть важную улику.` },
          { text: `<span dir="rtl" lang="he">כדי להחזיר גישה במהירות, אבדוק אם אפשר להשתמש זמנית בכתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> ואעדכן את צוות היישום.</span>`, correct: false, feedback: `Временный обход может быть полезен только после проверки политики и приоритета; сначала локализуй ошибку разрешения имени.` }
        ]
      },
      stage2: {
        prompt: `Выбери команду, которая проверит, какой DNS-ответ получает рабочая станция.`,
        commands: [
          { label: `Запросить DNS для hostname`, command: `nslookup portal.corp.example`, correct: true, output: `C:\\> nslookup portal.corp.example
Server:  dns01.corp.example
Address: 10.20.0.53

*** dns01.corp.example can't find portal.corp.example: NXDOMAIN`, finding: `Клиент обращается к DNS-серверу, но тот возвращает NXDOMAIN. Сверь ожидаемое имя и DNS-зону с владельцем сервиса; затем проверь корректность DNS-конфигурации.` },
          { label: `Посмотреть полученные сетевые параметры`, command: `ipconfig /all`, correct: false, output: `Ethernet adapter Ethernet:
   IPv4 Address. . . . . . . . . . . : 10.20.8.41
   Default Gateway . . . . . . . . . : 10.20.8.1
   DNS Servers . . . . . . . . . . . : 10.20.0.53
                                       10.20.0.54`, finding: `Это нужная предварительная проверка конфигурации, но она не показывает, какой ответ сервер даёт на точное имя.` },
          { label: `Очистить локальный DNS-кэш`, command: `ipconfig /flushdns`, correct: false, output: `Windows IP Configuration
Successfully flushed the DNS Resolver Cache.`, finding: `Сброс кэша может помочь при устаревшей локальной записи, но сначала зафиксируй ответ DNS и отличи локальный кэш от отсутствующей записи.` }
        ],
        cause: `DNS-сервер ответил NXDOMAIN. Подтверди правильность полного имени и ожидаемую запись. Если имя корректно, передай запрос ответственным за DNS; очистка кэша уместна только если есть признаки устаревшей локальной записи.`
      },
      diagnosis: {
        prompt: `Клиентский запрос к DNS-серверу вернул NXDOMAIN. Как лучше продолжить?`,
        choices: [
          { text: `Сразу очистить локальный кэш: NXDOMAIN всегда означает устаревшую запись на рабочей станции.`, correct: false, feedback: `NXDOMAIN пришёл от DNS-сервера; локальный кэш может быть отдельной гипотезой, но ответ сначала требует сверить имя и запись в зоне.` },
          { text: `Сверить точный FQDN и ожидаемую зону, сравнить ответ с авторитетным/альтернативным резолвером и передать владельцу DNS, если запись отсутствует.`, correct: true, feedback: `Это отличает опечатку, отрицательное кэширование и отсутствие записи; доступ по IP уже указывает, что IP-путь работает.` },
          { text: `Поскольку IP доступен, DNS не относится к инциденту; закрыть тикет и оставить IP как постоянный способ входа.`, correct: false, feedback: `Требуемый сервис доступен по имени; обходной IP не заменяет корректное разрешение и может обходить политики.` }
        ]
      },
      stage4: {
        prompt: `Выбери апдейт пользователю после получения NXDOMAIN.`,
        choices: [
          { text: `<span dir="rtl" lang="he">החיבור לפי כתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> עובד, אבל שרת ה־<span dir="ltr" style="unicode-bidi: isolate;">DNS</span> החזיר תשובת <span dir="ltr" style="unicode-bidi: isolate;">NXDOMAIN</span>. אני מאמת את שם השירות מול הצוות האחראי ואחזור אליך בשעה 11:20.</span>`, correct: true, feedback: `Сообщает проверенный факт, следующий шаг и точное время.` },
          { text: `<span dir="rtl" lang="he">ה־<span dir="ltr" style="unicode-bidi: isolate;">DNS</span> החזיר <span dir="ltr" style="unicode-bidi: isolate;">NXDOMAIN</span>. ביקשתי מהצוות לבדוק את הרשומה ואחזור לאחר שאקבל תשובה.</span>`, correct: false, feedback: `Факт и следующий шаг ясны, но нет точного времени обновления, даже если решения ещё не будет.` },
          { text: `<span dir="rtl" lang="he">החיבור לפי כתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> עובד. אפשר להשתמש בה זמנית בזמן שאני בודק את שם השירות מול הצוות.</span>`, correct: false, feedback: `Временный обход может быть согласован, но сначала обозначь ограничения и точное время обратной связи.` }
        ]
      }
    },
    {
      id: `backup-route`, title: `Основной канал упал, резервный не работает`, priority: `Отказоустойчивость`,
      summary: `После отказа основного канала трафик не проходит и по backup. Проверь доступность резервного участка и обратный маршрут.`,
      stage1: {
        prompt: `Клиент сообщает о падении основного канала и недоступности сервиса через резервный.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין ששני הנתיבים אינם מספקים כרגע שירות. אבדוק איזה קישור פעיל ואיזה מסלול מותקן, ואברר אם בוצע שינוי בצד האינטגרטור. אחזור אליך עם עדכון בשעה 16:10.</span>`, correct: true, feedback: `Спокойно подтверждает двойное влияние, начинает локализацию и обещает апдейт.` },
          { text: `<span dir="rtl" lang="he">אבדוק קודם את הקישור הראשי ואת התראות הספק, ואז אבקש מהאינטגרטור לבדוק את הגיבוי.</span>`, correct: false, feedback: `Порядок выглядит возможным, но при недоступности обоих путей нужно параллельно уточнить охват и проверить резервный next hop/маршрут.` },
          { text: `<span dir="rtl" lang="he">אפתח קריאה לצוות הרשת ואשלח עדכון אחרי שיחזרו אליי.</span>`, correct: false, feedback: `Эскалация уместна, но клиенту нужен контактный план и первичная проверка, а не неопределённое ожидание.` }
        ]
      },
      stage2: {
        prompt: `На стороне клиента говорят, что backup физически подключён. Как проверить наличие маршрута в клиентском VRF?`,
        commands: [
          { label: `Посмотреть таблицу маршрутов VRF`, command: `show ip route vrf CORP 10.90.0.0`, correct: true, output: `PE-HAIFA# show ip route vrf CORP 10.90.0.0
% Network not in table

PE-HAIFA# show ip route vrf CORP
Gateway of last resort is 10.90.255.2 to network 0.0.0.0
S    10.90.20.0/24 [1/0] via 10.90.255.2`, finding: `В VRF CORP не видно маршрута к проверяемой сети 10.90.0.0; показан другой статический маршрут. Проверь точный префикс и маршрут на клиентской стороне, включая обратный путь.` },
          { label: `Посмотреть L2 MAC-таблицу PE`, command: `show mac address-table`, correct: false, output: `Vlan    Mac Address       Type        Ports
  310   00d0.aa10.0031    DYNAMIC     Gi0/1`, finding: `MAC-таблица не подтверждает L3-маршрут клиентского VRF.` },
          { label: `Проверить версию устройства`, command: `show version`, correct: false, output: `Cisco IOS Software, Version 17.6
System uptime is 44 days, 8 hours`, finding: `Версия и uptime полезны в других случаях, но не отвечают на вопрос о маршруте.` }
        ],
        cause: `В показанной таблице VRF отсутствует требуемый префикс. Среди гипотез — не обновлён маршрут на backup со стороны интегратора, но это нужно подтвердить по конфигурации и маршрутам обеих сторон. Также проверь обратный маршрут.`
      },
      diagnosis: {
        prompt: `Запрос точного префикса не нашёл отдельную запись, но в выводе есть default route. Как интерпретировать это корректно?`,
        choices: [
          { text: `Целевой префикс не показан как отдельный маршрут, но default route может покрывать его; нужно проверить next hop, фактический путь и обратный маршрут.`, correct: true, feedback: `Отсутствие более специфичной записи не равно отсутствию любого пути, если установлен default route.` },
          { text: `Команда доказала, что до офиса нет никакого маршрута; можно сразу назначить виновной сторону backup.`, correct: false, feedback: `В таблице явно присутствует default route, а его работоспособность и зона ответственности ещё не подтверждены.` },
          { text: `Наличие default route доказывает, что резервный путь работает; проблема может быть только в DNS.`, correct: false, feedback: `Маршрут в таблице не подтверждает достижимость next hop, передачу трафика или обратный путь.` }
        ]
      },
      stage4: {
        prompt: `Выбери финальную формулировку: не обвиняй сторону до подтверждения.`,
        choices: [
          { text: `<span dir="rtl" lang="he">בטבלת ה־<span dir="ltr" style="unicode-bidi: isolate;">VRF</span> שבדקתי לא מופיע כרגע המסלול לרשת היעד. אני מתאם בדיקה של המסלול בצד הגיבוי ושל הנתיב החוזר עם הצוות המתאים. אעדכן אותך בשעה 16:25.</span>`, correct: true, feedback: `Излагает наблюдаемый факт, согласует проверку и называет время.` },
          { text: `<span dir="rtl" lang="he">המסלול הספציפי אינו מופיע בטבלת ה־<span dir="ltr" style="unicode-bidi: isolate;">VRF</span>. העברתי את הנתונים לצוות הניתוב ואעדכן אחרי שיחזרו.</span>`, correct: false, feedback: `Необвиняющая формулировка уместна, но клиенту всё ещё нужно точное время следующего обновления.` },
          { text: `<span dir="rtl" lang="he">הקישור בסניף פעיל. אני מבקש מהאינטגרטור לאמת את המסלול בצד המרכזי ונמשיך לפי התוצאה.</span>`, correct: false, feedback: `Шаг разумный, но сообщение не указывает, что уже обнаружено, и не даёт времени контакта.` }
        ]
      }
    },
    {
      id: `vpn-mtu`, title: `MTU в VPN-туннеле`, priority: `Деградация сервиса`,
      summary: `Малые запросы и TCP handshake проходят, но крупные транзакции зависают. Проверь размер пакета и DF bit.`,
      stage1: {
        prompt: `Клиент сообщает, что вход в систему работает, но отправка крупных транзакций зависает.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין שהבעיה מופיעה בהעברת נתונים גדולים. נבדוק את גודל המנות ואת הנתיב דרך ה־<span dir="ltr" style="unicode-bidi: isolate;">VPN</span>, תוך השוואה לבדיקה קטנה שעובדת. מתי התחילו העיכובים?</span>`, correct: true, feedback: `Отмечает размерозависимый симптом и задаёт полезный вопрос.` },
          { text: `<span dir="rtl" lang="he">החיבור נוצר, לכן אאסוף גם יומנים מהיישום ואשווה מול הזמן שבו העסקאות הגדולות נתקעות.</span>`, correct: false, feedback: `Сбор логов полезен, но размерозависимый симптом требует параллельной проверки MTU/DF до вывода, что причина в приложении.` },
          { text: `<span dir="rtl" lang="he">נבדוק הקטנת <span dir="ltr" style="unicode-bidi: isolate;">MSS</span> בצד אחד ונראה אם העסקאות מסתיימות.</span>`, correct: false, feedback: `MSS может быть релевантен для TCP, но менять его до измерений и подтверждения направления/пути преждевременно.` }
        ]
      },
      stage2: {
        prompt: `Выбери пробу, которая проверяет прохождение пакета заданного размера без IPv4-фрагментации.`,
        commands: [
          { label: `Ping с размером и DF bit из VRF`, command: `ping vrf CORP 10.40.1.10 size 1400 df-bit`, correct: true, output: `PE-HAIFA# ping vrf CORP 10.40.1.10 size 1400 df-bit
Type escape sequence to abort.
Sending 5, 1400-byte ICMP Echos to 10.40.1.10, timeout is 2 seconds:
Packet sent with the DF bit set
.....
Success rate is 0 percent (0/5)`, finding: `Пакеты такого размера с DF не получили ответа. Это совместимо с проблемой MTU или фильтрацией/потерей ICMP; сравни с меньшими размерами и проверь обе стороны и путь.` },
          { label: `Обычный ping без размера`, command: `ping vrf CORP 10.40.1.10`, correct: false, output: `Sending 5, 100-byte ICMP Echos to 10.40.1.10:
!!!!!
Success rate is 100 percent (5/5)`, finding: `Малый ping проходит, но это не проверяет MTU для более крупных пакетов.` },
          { label: `Оценить путь и промежуточные переходы`, command: `traceroute vrf CORP 10.40.1.10`, correct: false, output: `Type escape sequence to abort.
Tracing the route to 10.40.1.10
  1 10.40.255.1  2 msec  2 msec  1 msec
  2  *  *  *
  3 10.40.1.10  18 msec  17 msec  19 msec`, finding: `Трассировка подтверждает некоторые переходы, но не проверяет размерозависимую потерю при DF.` }
        ],
        cause: `Большой ping с DF не получил ответа, тогда как обычный малый ping проходит. Это указывает на возможную проблему MTU/PMTUD, но ICMP-фильтрация тоже возможна. Повтори проверки с разными размерами, проверь обратное направление и эскалируй с точным выводом.`
      },
      diagnosis: {
        prompt: `Малый ping проходит, 1400-byte probe с DF не получает ответа. Какой следующий вывод наиболее точен?`,
        choices: [
          { text: `Туннель точно имеет MTU 1400; уменьшаем MTU всех интерфейсов без дополнительных проверок.`, correct: false, feedback: `Один неуспешный размер не устанавливает точное MTU; возможны фильтрация ICMP, потери или асимметрия.` },
          { text: `TCP handshake прошёл, поэтому крупные транзакции зависают из-за приложения, а сеть исключена.`, correct: false, feedback: `Handshake обменивается небольшими сегментами и не исключает black hole для больших пакетов.` },
          { text: `Есть гипотеза MTU/PMTUD или фильтрации ICMP. Сравнить размеры до порога в обоих направлениях и проверить туннельные накладные расходы и обратный путь.`, correct: true, feedback: `Это сохраняет несколько реалистичных гипотез и задаёт измерения, которые помогут их различить.` }
        ]
      },
      stage4: {
        prompt: `Сформулируй аккуратный апдейт без преждевременного объявления причины.`,
        choices: [
          { text: `<span dir="rtl" lang="he">בדיקת <span dir="ltr" style="unicode-bidi: isolate;">ping</span> קטן הצליחה, אך בדיקה בגודל <span dir="ltr" style="unicode-bidi: isolate;">1400</span> עם <span dir="ltr" style="unicode-bidi: isolate;">DF</span> לא קיבלה תשובה. אני משווה גדלים ובודק את שני כיווני הנתיב; אחזור אליך בשעה 12:40.</span>`, correct: true, feedback: `Разделяет факт и гипотезу, называет следующий шаг и время.` },
          { text: `<span dir="rtl" lang="he">בדיקת <span dir="ltr" style="unicode-bidi: isolate;">1400</span> עם <span dir="ltr" style="unicode-bidi: isolate;">DF</span> לא קיבלה תשובה. העברתי את הממצא לצוות הרשת ואעדכן כשאקבל ניתוח.</span>`, correct: false, feedback: `Факт и эскалация есть, но нет точного времени следующего контакта и параллельных проверок.` },
          { text: `<span dir="rtl" lang="he">בדיקה קטנה והקמת <span dir="ltr" style="unicode-bidi: isolate;">TCP</span> הצליחו. אבקש להקטין את ה־<span dir="ltr" style="unicode-bidi: isolate;">MSS</span> בצד אחד ונראה אם העסקאות יסתיימו.</span>`, correct: false, feedback: `Не проси менять MSS до измерений и согласованного изменения; это пока одна из гипотез.` }
        ]
      }
    },
    {
      id: `clinic-flaps`, title: `Периодические обрывы в больничной кассе`, priority: `Повторяющиеся обрывы`,
      summary: `В отделении Кופת חולים периодически пропадает связь. Проверь uptime/reload и ошибки интерфейса, затем оформи выезд техника при необходимости.`,
      stage1: {
        prompt: `Клиника сообщает о повторяющихся кратких обрывах критичного рабочего сервиса.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין שהניתוקים החוזרים מפריעים לעבודה. אבדוק את זמני האירועים, את ה־<span dir="ltr" style="unicode-bidi: isolate;">uptime</span> ואת שגיאות הממשק, ואעדכן אותך בשעה 09:50. האם יש דפוס קבוע בזמן?</span>`, correct: true, feedback: `Признаёт влияние, собирает временной шаблон и объясняет проверки.` },
          { text: `<span dir="rtl" lang="he">אני אפתח בדיקה מול צוות הרשת ואבקש מהם לבדוק אם היו ניתוקים באזור.</span>`, correct: false, feedback: `Эскалация возможна, но сначала собери временные метки, масштаб и признаки на конкретном CE/порту, чтобы передать полезные данные.` },
          { text: `<span dir="rtl" lang="he">אם זה קורה שוב, בקשו מאיש התחזוקה לבדוק את החשמל ונמשיך משם.</span>`, correct: false, feedback: `Питание — одна из гипотез, но не откладывай фиксацию уже повторившихся событий и сетевых ошибок.` }
        ]
      },
      stage2: {
        prompt: `Для проверки перезапусков и причин последней перезагрузки выбери show version.`,
        commands: [
          { label: `Проверить uptime и причину reload`, command: `show version`, correct: true, output: `BRANCH-CE# show version
Cisco IOS Software, Version 15.7(3)M
System uptime is 0 days, 0 hours, 18 minutes
System returned to ROM by power-on
Last reload reason: Power failure

BRANCH-CE# show interfaces GigabitEthernet0/0
GigabitEthernet0/0 is up, line protocol is up
  5 minute input rate 12000 bits/sec
  12 input errors, 8 CRC, 0 frame, 0 overrun, 0 ignored`, finding: `Короткий uptime и power failure указывают на недавний перезапуск; счётчики CRC также требуют проверки физического участка. Сверь временные метки с жалобами и оформи согласованный выезд.` },
          { label: `Сопоставить системные события с временем обрыва`, command: `show logging | include RELOAD|POWER|LINK`, correct: false, output: `Dec 13 08:31:02: %SYS-5-RELOAD: Reload requested by power failure
Dec 13 08:32:11: %LINK-3-UPDOWN: Interface Gi0/0, changed state to up
Dec 13 08:32:13: %LINEPROTO-5-UPDOWN: Line protocol on Gi0/0, changed state to up`, finding: `Журнал помогает сопоставить событие по времени, но отдельная команда show version нужна для требуемых uptime и причины последней перезагрузки.` },
          { label: `Проверить счётчики ошибок интерфейса`, command: `show interfaces GigabitEthernet0/0`, correct: false, output: `GigabitEthernet0/0 is up, line protocol is up
  12 input errors, 8 CRC, 0 frame, 0 overrun
  3 interface resets`, finding: `Счётчики CRC и resets важны для физической диагностики, но сами по себе не сообщают uptime и причину reload.` }
        ],
        cause: `Данные показывают недавнюю перезагрузку с причиной power failure и счётчики CRC. Это обоснование для проверки питания и физического участка на месте, но точную первопричину подтвердит дальнейшая диагностика. Согласуй визит טכנאי שטח и окно доступа.`
      },
      diagnosis: {
        prompt: `Uptime равен 18 минутам, last reload — power failure, есть CRC errors. Что следует сделать?`,
        choices: [
          { text: `Зафиксировать совпадение времени обрыва и reload, проверить питание и физический участок, согласовать визит техника; не объявлять единственную причину без подтверждения.`, correct: true, feedback: `Reload и CRC — два важных наблюдения, но их связь нужно проверить по временным меткам и осмотру.` },
          { text: `Счётчики CRC доказывают повреждение кабеля; заменить кабель и закрыть заявку без проверки питания.`, correct: false, feedback: `CRC указывают на ошибки канального участка, но не определяют конкретный компонент и не объясняют сами по себе reload.` },
          { text: `Power failure окончательно доказывает проблему электросети клиента; передать ответственность и закрыть инцидент.`, correct: false, feedback: `Причина reload важна, но требует подтверждения площадкой; повторяющиеся CRC остаются отдельным фактом для проверки.` }
        ]
      },
      stage4: {
        prompt: `Выбери апдейт и следующий шаг для ответственного контакта клиники.`,
        choices: [
          { text: `<span dir="rtl" lang="he">מצאתי שהציוד הופעל מחדש לפני 18 דקות ונרשמו שגיאות <span dir="ltr" style="unicode-bidi: isolate;">CRC</span>. אני מתאם בדיקת חשמל וקישור עם טכנאי שטח; אעדכן אותך בשעה 10:05 לגבי מועד ההגעה.</span>`, correct: true, feedback: `Сообщает наблюдения, согласованный следующий шаг и время обновления.` },
          { text: `<span dir="rtl" lang="he">נרשמו הפעלה מחדש ושגיאות <span dir="ltr" style="unicode-bidi: isolate;">CRC</span>. פתחתי תיאום עם טכנאי שטח ונעדכן על מועד הביקור.</span>`, correct: false, feedback: `Статус и действие есть, но назови точное время следующего контакта по записи техника.` },
          { text: `<span dir="rtl" lang="he">הציוד הופעל מחדש ויש שגיאות ביציאה. נמשיך לעקוב אחרי הממשק ונעדכן אם יופיע ניתוק נוסף.</span>`, correct: false, feedback: `Наблюдение полезно, но при повторных обрывах нужен активный следующий шаг, а не ожидание нового сбоя.` }
        ]
      }
    },
    {
      id: `missing-vrf-route`, title: `Новый филиал не видит центральный офис`, priority: `Новая площадка`,
      summary: `Интерфейс филиала поднят, но корпоративная сеть недоступна. Проверь нужный префикс в таблице маршрутов VRF.`,
      stage1: {
        prompt: `Новый филиал сообщает, что не может открыть ресурсы центрального офиса.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין שהסניף החדש עדיין אינו מחובר לשירותים המרכזיים. נבדוק את מצב הממשק ואת המסלול ב־<span dir="ltr" style="unicode-bidi: isolate;">VRF</span>, ונשווה לכתובת היעד המדויקת. אחזור אליך בשעה 13:30.</span>`, correct: true, feedback: `Подтверждает влияние, проверяет интерфейс и маршрут назначения.` },
          { text: `<span dir="rtl" lang="he">אבדוק אם יש קישור פעיל לסניף ואשווה את כתובת היעד להגדרות שקיבלנו.</span>`, correct: false, feedback: `Хорошее начало, но нужно также подтвердить масштаб влияния и назвать клиенту время следующего обновления.` },
          { text: `<span dir="rtl" lang="he">אעביר את הבדיקה לצוות ה־<span dir="ltr" style="unicode-bidi: isolate;">VPN</span>; הם יבדקו את הטבלאות ויחזרו אליכם.</span>`, correct: false, feedback: `Передача профильной команде может понадобиться, но сначала зафиксируй точный destination и проверь наличие маршрута в правильном VRF.` }
        ]
      },
      stage2: {
        prompt: `Интерфейс филиала up/up. Выбери проверку маршрута центрального офиса в VRF клиента.`,
        commands: [
          { label: `Проверить префикс в таблице VRF`, command: `show ip route vrf CORP 10.100.0.0`, correct: true, output: `PE-HAIFA# show ip route vrf CORP 10.100.0.0
% Network not in table

PE-HAIFA# show ip route vrf CORP
Gateway of last resort is not set
C    10.200.1.0/30 is directly connected, GigabitEthernet0/2`, finding: `Целевая сеть отсутствует в VRF, а default route не задан. Зафиксируй точный префикс, сверь ожидаемую схему и проверь анонс маршрута со стороны ответственной команды.` },
          { label: `Проверить адреса и состояние CE-интерфейсов`, command: `show ip interface brief`, correct: false, output: `Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/2      10.200.1.1      YES NVRAM  up                    up
GigabitEthernet0/3      unassigned      YES unset   administratively down down`, finding: `Интерфейс филиала выглядит поднятым, но эта команда не показывает, существует ли маршрут к центральному префиксу в правильном VRF.` },
          { label: `Посмотреть глобальную таблицу маршрутизации`, command: `show ip route 10.100.0.0`, correct: false, output: `Routing entry for 10.100.0.0/16
  Known via "ospf 10", distance 110, metric 20
  * 192.0.2.1, via GigabitEthernet0/0`, finding: `Маршрут в глобальной таблице не доказывает наличие того же префикса в клиентском VRF.` }
        ],
        cause: `В выводе нет целевого префикса и default route. Уточни ожидаемый префикс, проверь объявление маршрута и обратную связность. Передай факты профильной маршрутизационной команде; не меняй таблицу маршрутов без полномочий.`
      },
      diagnosis: {
        prompt: `В VRF нет целевого префикса и не задан default route; connected-сеть относится к новому филиалу. Где продолжить проверку?`,
        choices: [
          { text: `Добавить статический маршрут на PE сразу, используя адрес шлюза клиента из connected-сети.`, correct: false, feedback: `Изменение маршрутизации без подтверждённого плана и полномочий может создать неверный или односторонний путь.` },
          { text: `Проверить ожидаемый префикс, его импорт/анонс в нужный VRF и обратный маршрут; эскалировать с выводом обеих сторон.`, correct: true, feedback: `Отсутствующая запись и отсутствие default route указывают на проверку распространения маршрута и обратного направления.` },
          { text: `Поскольку интерфейс connected, центральная сеть должна быть достижима; проверить только ARP на ПК.`, correct: false, feedback: `Connected подтверждает только непосредственно подключённую сеть филиала, а не маршрут к центральной сети.` }
        ]
      },
      stage4: {
        prompt: `Выбери статус для контакта филиала.`,
        choices: [
          { text: `<span dir="rtl" lang="he">הממשק של הסניף פעיל, אך המסלול לרשת המרכזית אינו מופיע בטבלת ה־<span dir="ltr" style="unicode-bidi: isolate;">VRF</span> שבדקתי. העברתי את הממצאים לבדיקת ניתוב ואחזור אליך בשעה 13:45.</span>`, correct: true, feedback: `Точно отделяет факт от причины, описывает эскалацию и срок.` },
          { text: `<span dir="rtl" lang="he">המסלול ליעד אינו מופיע ב־<span dir="ltr" style="unicode-bidi: isolate;">VRF</span>. העברתי את הממצאים לצוות הניתוב ואעדכן כשאקבל תשובה.</span>`, correct: false, feedback: `Точно передаёт наблюдение и эскалацию, но не устанавливает время следующего обновления.` },
          { text: `<span dir="rtl" lang="he">הממשק בסניף פעיל. אני מבקש מהאינטגרטור לאמת את הנתיב מהצד המרכזי ואמשיך בבדיקה.</span>`, correct: false, feedback: `Следующий шаг разумен, но сообщи, что маршрут отсутствует в проверенном VRF, и назначь время обратной связи.` }
        ]
      }
    },
    {
      id: `acl-port-search`, title: `Блокировка сервиса и поиск порта устройства`, priority: `Фильтрация и L2-поиск`,
      summary: `Одно устройство не достигает сервиса. Сопоставь IP и MAC, найди физический порт, затем передай проверку ACL/Firewall ответственному специалисту.`,
      stage1: {
        prompt: `Пользователь сообщает, что сервис заблокирован только на одном рабочем месте.`,
        choices: [
          { text: `<span dir="rtl" lang="he">אני מבין שהשירות חסום בתחנה אחת. נבדוק את כתובת התחנה, את הנתיב ואת כללי הסינון המתאימים. אם נאתר את היציאה, נעביר את המידע לצוות שמנהל את המתג או את חומת האש. מה כתובת ה־<span dir="ltr" style="unicode-bidi: isolate;">IP</span> של התחנה?</span>`, correct: true, feedback: `Собирает адрес и описывает контролируемую диагностику и границу ответственности.` },
          { text: `<span dir="rtl" lang="he">אעביר את האירוע לצוות חומת האש ואבקש מהם לבדוק חסימה לתחנה הזאת.</span>`, correct: false, feedback: `Это возможный владелец проверки, но сначала собери IP/MAC и точный поток; иначе команда не сможет быстро проверить правило.` },
          { text: `<span dir="rtl" lang="he">נבדוק אם התחנה נמצאת ב־<span dir="ltr" style="unicode-bidi: isolate;">VLAN</span> הנכונה ונשווה לתחנה תקינה.</span>`, correct: false, feedback: `Сравнение VLAN разумно, но пользователь сообщил об одном сервисе; уточни destination/protocol и локализуй порт до вывода о сегментации.` }
        ]
      },
      stage2: {
        prompt: `Найди MAC по известному IP на шлюзе, затем сопоставь MAC с физическим портом коммутатора.`,
        commands: [
          { label: `Сопоставить ARP и MAC-таблицу`, command: `show ip arp 10.50.20.44; show mac address-table address 00aa.11bb.22cc`, correct: true, output: `SW-GW# show ip arp 10.50.20.44
Protocol  Address       Age (min)  Hardware Addr   Type   Interface
Internet  10.50.20.44          2   00aa.11bb.22cc  ARPA   Vlan20

ACCESS-SW# show mac address-table address 00aa.11bb.22cc
          Mac Address Table
Vlan    Mac Address       Type        Ports
  20    00aa.11bb.22cc    DYNAMIC     Gi1/0/17`, finding: `ARP сопоставил IP с MAC, а таблица MAC показала порт Gi1/0/17 в VLAN 20. Передай это ответственному за ACL/Firewall для проверки конкретного источника, назначения, протокола и порта.` },
          { label: `Найти IP-адрес в ARP-кэше шлюза`, command: `show ip arp 10.50.20.44`, correct: false, output: `Protocol  Address       Age (min)  Hardware Addr   Type   Interface
Internet  10.50.20.44          2   00aa.11bb.22cc  ARPA   Vlan20`, finding: `Это правильно связывает IP с MAC, но ещё не показывает, на каком физическом порту коммутатора находится MAC.` },
          { label: `Найти MAC-адрес в таблице коммутатора`, command: `show mac address-table address 00aa.11bb.22cc`, correct: false, output: `Vlan    Mac Address       Type        Ports
  20    00aa.11bb.22cc    DYNAMIC     Gi1/0/17`, finding: `Это показывает порт для известного MAC, но сначала нужно подтвердить, что найденный MAC относится к указанному IP.` }
        ],
        cause: `Устройство видно на Gi1/0/17 VLAN 20. Это определяет порт доступа, но само по себе не доказывает ACL-блокировку. Уточни точный поток и попроси уполномоченную команду проверить правила и логи Firewall/ACL.`
      },
      diagnosis: {
        prompt: `ARP связал IP с MAC, а MAC-таблица нашла Gi1/0/17 в VLAN 20. Что доказывают эти данные?`,
        choices: [
          { text: `Устройство доступно приложению: обучение MAC исключает ACL, Firewall и проблемы обратного пути.`, correct: false, feedback: `L2-обучение показывает расположение MAC, но не проверяет L3/L4-доступ к приложению.` },
          { text: `Нужно отключить ACL на access-порту на минуту, чтобы подтвердить блокировку.`, correct: false, feedback: `Такое изменение не изолирует правило и может нарушить безопасность; сначала нужны данные потока и проверка владельца политики.` },
          { text: `Устройство видно на порту Gi1/0/17; дальше сверить точный source/destination, protocol/port, направление и логи фильтрации у ответственной команды.`, correct: true, feedback: `ARP и MAC-таблица локализовали порт, но для причины блокировки нужны параметры потока и политика.` }
        ]
      },
      stage4: {
        prompt: `Выбери апдейт, который передаёт точные факты без изменения правил безопасности.`,
        choices: [
          { text: `<span dir="rtl" lang="he">מצאתי את התחנה <span dir="ltr" style="unicode-bidi: isolate;">10.50.20.44</span> ביציאה <span dir="ltr" style="unicode-bidi: isolate;">Gi1/0/17</span> ב־<span dir="ltr" style="unicode-bidi: isolate;">VLAN 20</span>. אני מעביר לצוות האבטחה לבדוק את כללי הסינון מול כתובת השירות, ואעדכן אותך בשעה 15:00.</span>`, correct: true, feedback: `Передаёт IP, порт, VLAN, следующий шаг и время обновления.` },
          { text: `<span dir="rtl" lang="he">מצאתי את התחנה ביציאה <span dir="ltr" style="unicode-bidi: isolate;">Gi1/0/17</span> והעברתי את הפרטים לצוות האבטחה לבדיקת הכללים. אחזור אחרי הבדיקה.</span>`, correct: false, feedback: `Порт найден и проверка передана, но следующему контакту нужно назначить точное время.` },
          { text: `<span dir="rtl" lang="he">מצאתי את התחנה ביציאה הנכונה. אבקש ממנהל הרשת לבדוק תחילה את שיוך ה־<span dir="ltr" style="unicode-bidi: isolate;">VLAN</span> ואעדכן בהמשך.</span>`, correct: false, feedback: `VLAN можно сверить, но уже найден VLAN 20; проверь точный поток и фильтрацию, а клиенту назови конкретный срок.` }
        ]
      }
    }
  ];
}());
