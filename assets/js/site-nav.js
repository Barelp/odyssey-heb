(function() {
  const scriptEl = document.currentScript || document.querySelector('script[src*="site-nav.js"]');
  const root = (scriptEl && scriptEl.getAttribute('data-root')) || '';

  const tocData = {
  "guides": [
    {
      "slug": "intro",
      "title": "מָבוֹא כְּלָלִי לָאוֹדִיסֵאָה",
      "path": "intro.html",
      "sections": [
        {
          "label": "חֵלֶק א׳",
          "title": "הָאוֹדִיסֵאָה בִּקְצָרָה: מַסַּע הַשִּׁיבָה שֶׁל אוֹדִיסֵאוּס",
          "path": "intro.html#full-summary"
        },
        {
          "label": "חֵלֶק ב׳",
          "title": "מִי פּוֹעֵל בָּאוֹדִיסֵאָה? סוּגֵי הַיֵּשׁוּיוֹת בַּסֵּדֶר הַקּוֹסְמִי",
          "path": "intro.html#entities"
        },
        {
          "label": "•",
          "title": "זִירָה מְיֻחֶדֶת: מַהוּ הַשְּׁאוֹל (הָאדֵס)?",
          "path": "intro.html#mythic-figures"
        },
        {
          "label": "חֵלֶק ג׳",
          "title": "כְּדַאי לָדַעַת: טְרוֹיָה, אִיתָקָה וְהַשְׁפָּעַת הָאוֹדִיסֵאָה",
          "path": "intro.html#troy-ithaca"
        },
        {
          "label": "חֵלֶק ד׳",
          "title": "הָעַמִּים וְהַשְּׁבָטִים בְּאַגַּן הַיָּם הָאֵגָאִי וְהַיּוֹנִי",
          "path": "intro.html#peoples"
        },
        {
          "label": "•",
          "title": "מַפַּת הַזִּירָה הַהוֹמֵרִית",
          "path": "intro.html#map-section"
        },
        {
          "label": "חֵלֶק ה׳",
          "title": "בִּטּוּיִים שֶׁמְּקוֹרָם בָּאוֹדִיסֵאָה",
          "path": "intro.html#idioms"
        }
      ]
    },
    {
      "slug": "about",
      "title": "אוֹדוֹת הַמַּהֲדוּרָה וְהַתַּרְגּוּם",
      "path": "about.html",
      "sections": [
        {
          "label": "1.",
          "title": "לָמָּה נִבְנָה הָאֲתָר הַזֶּה?",
          "path": "about.html#why-this-site"
        },
        {
          "label": "2.",
          "title": "עֶקְרוֹנוֹת הַמַּהֲדוּרָה: כֵּיצַד נִבְנֵית הַמַּהֲדוּרָה הַמְּבֹאֶרֶת?",
          "path": "about.html#edition-principles"
        },
        {
          "label": "3.",
          "title": "מְנוֹעַ חִפּוּשׂ מוֹרְפוֹלוֹגִי מִתְקַדֵּם לְאִתּוּר דְּמוּיוֹת וּמֻשָּׂגִים",
          "path": "about.html#search-feature"
        },
        {
          "label": "4.",
          "title": "הַתָּכְנִית לְהַשְׁלָמַת כָּל הַסֵּפֶר וּמַצַּב הַהִתְקַדְּמוּת",
          "path": "about.html#roadmap"
        },
        {
          "label": "5.",
          "title": "צוּר קֶשֶׁר וּמָשׁוֹב: דִּוּוּחַ עַל טָעוּיוֹת וְהַצָּעוֹת בְּ־GitHub",
          "path": "about.html#contact"
        }
      ]
    },
    {
      "slug": "indexes",
      "title": "מַפְתְּחוֹת",
      "path": "names.html",
      "sections": [
        {
          "label": "",
          "title": "מַפְתֵּחַ הַשֵּׁמוֹת וְהַדְּמֻיּוֹת",
          "path": "names.html"
        },
        {
          "label": "",
          "title": "מַפְתֵּחַ הַמְּקוֹמוֹת וְהָאֲתָרִים",
          "path": "places.html"
        },
        {
          "label": "",
          "title": "מַפְתֵּחַ הַמֻּנָּחִים הַמִּיתוֹלוֹגִיִּים",
          "path": "terms.html"
        }
      ]
    },
    {
      "slug": "appendices",
      "title": "נִסְפָּחִים",
      "path": "iliad.html",
      "sections": [
        {
          "label": "נִסְפָּח א׳",
          "title": "הָאִילִיאָדָה: הָאֶפּוֹס הַמַּקְבִּיל וְהַקֶּשֶׁר לָאוֹדִיסֵאָה",
          "path": "iliad.html"
        },
        {
          "label": "•",
          "title": "הַקֶּשֶׁר בֵּין הָאִילִיאָדָה לָאוֹדִיסֵאָה",
          "path": "iliad.html#connection"
        },
        {
          "label": "•",
          "title": "תַּקְצִיר הָאִילִיאָדָה (24 הַשִּׁירִים)",
          "path": "iliad.html#iliad-summary"
        }
      ]
    }
  ],
  "books": [
    {
      "num": 1,
      "slug": "book-01",
      "title": "שִׁיר רִאשׁוֹן (α – אַלְפָא)",
      "intro": "book-01/index.html",
      "pages": [
        {
          "num": 1,
          "title": "מוֹעֶצֶת הָאֵלִים וְשִׁבְיוֹ שֶׁל אוֹדִיסֵאוּס",
          "path": "book-01/page-01.html"
        },
        {
          "num": 2,
          "title": "תְּחִנַּת אַתֵנָה לְזֵאוּס וְהַיְּרִידָה לְאִיתָקָה",
          "path": "book-01/page-02.html"
        },
        {
          "num": 3,
          "title": "סְעוּדַת הַמְּחַזְּרִים הַחֲצוּפִים וְהַכְנָסַת הָאוֹרְחִים שֶׁל טֵלֵמָאכוֹס",
          "path": "book-01/page-03.html"
        },
        {
          "num": 4,
          "title": "שִׂיחַת מֶנְטֵס וְטֵלֵמָאכוֹס: הַתִּקְוָה שֶׁאוֹדִיסֵאוּס חַי",
          "path": "book-01/page-04.html"
        },
        {
          "num": 5,
          "title": "תָּכְנִית הַפְּעֻלָּה שֶׁל אַתֵנָה וְהַמּוֹפֵת שֶׁל אוֹרֶסְטֵס",
          "path": "book-01/page-05.html"
        },
        {
          "num": 6,
          "title": "שִׁירַת פֶמְיוֹס, דִּמְעוֹת פֶּנֶלוֹפָּה וְהִתְבַּגְּרוּת טֵלֵמָאכוֹס",
          "path": "book-01/page-06.html"
        },
        {
          "num": 7,
          "title": "הָעִמּוּת עִם אַנְטִינוֹאוֹס וְאֵוּרִימָכוֹס, וְהַלַּיְלָה בְּחַדְרוֹ שֶׁל טֵלֵמָאכוֹס",
          "path": "book-01/page-07.html"
        }
      ]
    },
    {
      "num": 2,
      "slug": "book-02",
      "title": "שִׁיר שֵׁנִי (β – בֵּטָא)",
      "intro": "book-02/index.html",
      "pages": [
        {
          "num": 1,
          "title": "אֲסֵפַת אִיתָקָה וְזַעֲקַת טֵלֵמָאכוֹס אֶל הָעָם",
          "path": "book-02/page-01.html"
        },
        {
          "num": 2,
          "title": "תַּחְבּוּלַת הַתַּכְרִיךְ וַעֲמִידַת טֵלֵמָאכוֹס מוּל אַנְטִינוֹאוֹס",
          "path": "book-02/page-02.html"
        },
        {
          "num": 3,
          "title": "אוֹת שְׁנֵי הַנְּשָׁרִים וְזַעַם אֶוּרִימָאכוֹס",
          "path": "book-02/page-03.html"
        },
        {
          "num": 4,
          "title": "דְּרִישַׁת הַסְּפִינָה, תּוֹכַחַת מֶנְטוֹר וּפִזּוּר הָאֲסֵפָה",
          "path": "book-02/page-04.html"
        },
        {
          "num": 5,
          "title": "הִתְגַּלּוּת אַתֵנָה בַּחוֹף וְהָעִמּוּת עִם הַמְּחַזְּרִים",
          "path": "book-02/page-05.html"
        },
        {
          "num": 6,
          "title": "הֲכָנַת הַצֵּידָה וּשְׁבוּעַת אֶוּרִיקְלֵיאָה בַּסֵּתֶר",
          "path": "book-02/page-06.html"
        },
        {
          "num": 7,
          "title": "סְפִינַת נוֹאֶמוֹן וְהַפְלָגַת הַלַּיְלָה לְפִּילוֹס",
          "path": "book-02/page-07.html"
        }
      ]
    },
    {
      "num": 3,
      "slug": "book-03",
      "title": "שִׁיר שְׁלִישִׁי (γ – גַּמָּא)",
      "intro": "book-03/index.html",
      "pages": [
        {
          "num": 1,
          "title": "הַנְּחִיתָה בְּפִּילוֹס וְהַקְרָבַת הַפָּרִים לְפוֹסֵידוֹן",
          "path": "book-03/page-01.html"
        },
        {
          "num": 2,
          "title": "קַבָּלַת הַפָּנִים וּשְׁאֵלַת טֵלֵמָאכוֹס אֶל נֶסְטוֹר",
          "path": "book-03/page-02.html"
        },
        {
          "num": 3,
          "title": "זִכְרוֹנוֹת טְרוֹיָה וְהַמְּרִיבָה בֵּין בְּנֵי אַטְרֵאוּס",
          "path": "book-03/page-03.html"
        },
        {
          "num": 4,
          "title": "הַפְלָגַת הַשִּׁיבָה וְגוֹרַל מַלְכֵי הָאֲכָאִים",
          "path": "book-03/page-04.html"
        },
        {
          "num": 5,
          "title": "סִפּוּר אֲגַמֶמְנוֹן, אֵיגִיסְתוֹס וְנִקְמַת אוֹרֶסְטֵס",
          "path": "book-03/page-05.html"
        },
        {
          "num": 6,
          "title": "עֲצַת נֶסְטוֹר וְהִתְעוֹפְפוּת אַתֵנָה כְּנֶשֶׁר",
          "path": "book-03/page-06.html"
        },
        {
          "num": 7,
          "title": "הַזֶּבַח לְאַתֵנָה וְהַיְּצִיאָה בַּמֶּרְכָּבָה לִסְפַּרְטָה",
          "path": "book-03/page-07.html"
        }
      ]
    },
    {
      "num": 4,
      "slug": "book-04",
      "title": "שִׁיר רְבִיעִי (δ – דַּלְתָא)",
      "intro": "book-04/index.html",
      "pages": [
        {
          "num": 1,
          "title": "הַהַגָּעָה לְאַרְמוֹן מֶנֶלָאוֹס בִּסְפַּרְטָה",
          "path": "book-04/page-01.html"
        },
        {
          "num": 2,
          "title": "שִׂיחַת מֶנֶלָאוֹס וְהוֹפָעַת הֶלֶנָה",
          "path": "book-04/page-02.html"
        },
        {
          "num": 3,
          "title": "זִהוּי טֵלֵמָאכוֹס וְדִמְעוֹת הַזִּכָּרוֹן",
          "path": "book-04/page-03.html"
        },
        {
          "num": 4,
          "title": "סַם הַשִּׁכְחָה וְסִפּוּרֵי טְרוֹיָה",
          "path": "book-04/page-04.html"
        },
        {
          "num": 5,
          "title": "אֵידוֹתֵאָה וּפְּרוֹטֵאוֹס זְקַן הַיָּם",
          "path": "book-04/page-05.html"
        },
        {
          "num": 6,
          "title": "הַמַּאֲרָב לִפְרוֹטֵאוֹס וְרֶצַח אֲגַמֶמְנוֹן",
          "path": "book-04/page-06.html"
        },
        {
          "num": 7,
          "title": "גּוֹרַל אוֹדִיסֵאוֹס וּמַתְּנוֹת מֶנֶלָאוֹס",
          "path": "book-04/page-07.html"
        },
        {
          "num": 8,
          "title": "מְזִמַּת הַחֲצוּפִים וְאַזְהָרַת מֵדוֹן",
          "path": "book-04/page-08.html"
        },
        {
          "num": 9,
          "title": "צַעַר פֶּנֶלוֹפָּה וּתְפִלָּתָהּ לְאַתֵנָה",
          "path": "book-04/page-09.html"
        },
        {
          "num": 10,
          "title": "חֲלוֹם הָרְפָאִים וְהַמַּאֲרָב בְּאַסְטֶרִיס",
          "path": "book-04/page-10.html"
        }
      ]
    },
    {
      "num": 5,
      "slug": "book-05",
      "title": "שִׁיר חֲמִישִׁי (ε – אֶפְּסִילוֹן)",
      "intro": "book-05/index.html",
      "pages": [
        {
          "num": 1,
          "title": "מוֹעֶצֶת הָאֵלִים הַשְּׁנִיָּה וּמְעוּף הֶרְמֵס לְאוֹגִיגְיָה",
          "path": "book-05/page-01.html"
        },
        {
          "num": 2,
          "title": "צַו זֵאוּס וּמְחָאַת קָלִיפְּסוֹ עַל קִנְאַת הָאֵלִים",
          "path": "book-05/page-02.html"
        },
        {
          "num": 3,
          "title": "בְּכִי אוֹדִיסֵאוּס וּבְחִירָתוֹ בְּחַיֵּי אֱנוֹשׁ עַל אַלְמָוֶת",
          "path": "book-05/page-03.html"
        },
        {
          "num": 4,
          "title": "בְּנִיַּת הָרַפְסוֹדָה וְהַהַפְלָגָה לְאוֹר הַכּוֹכָבִים",
          "path": "book-05/page-04.html"
        },
        {
          "num": 5,
          "title": "סְעָרַת פּוֹסֵידוֹן וְצָעִיף הָאֵלָה אִינוֹ־לֵוּקוֹתֵאָה",
          "path": "book-05/page-05.html"
        },
        {
          "num": 6,
          "title": "הַשְּׁחִיָּה בַּגַּלִּים, הַסְּלָעִים וְהַתְּחִנָּה לְאֵל הַנָּהָר",
          "path": "book-05/page-06.html"
        },
        {
          "num": 7,
          "title": "הַזַּיִת הַכָּפוּל וְשֵׁנַת הַיְּשׁוּעָה תַּחַת עֲרֵמַת הֶעָלִים",
          "path": "book-05/page-07.html"
        }
      ]
    },
    {
      "num": 6,
      "slug": "book-06",
      "title": "שִׁיר שִׁשִּׁי (ζ – זֵטָא)",
      "intro": "book-06/index.html",
      "pages": [
        {
          "num": 1,
          "title": "הַחֲלוֹם שֶׁשָּׁלְחָה אַתֵנָה לְנַאוּסִיקָאָה",
          "path": "book-06/page-01.html"
        },
        {
          "num": 2,
          "title": "הַכְּבִיסָה וּמִשְׂחַק הַכַּדּוּר עַל גְּדַת הַנָּהָר",
          "path": "book-06/page-02.html"
        },
        {
          "num": 3,
          "title": "יְקִיצַת אוֹדִיסֵאוּס וּנְאוּם הַתַּחֲנוּנִים",
          "path": "book-06/page-03.html"
        },
        {
          "num": 4,
          "title": "הַכְנָסַת הָאוֹרְחִים וְזֹהַר אוֹדִיסֵאוּס",
          "path": "book-06/page-04.html"
        },
        {
          "num": 5,
          "title": "עֲצַת נַאוּסִיקָאָה וְהַתְּפִלָּה בְּחֻרְשַׁת אַתֵנָה",
          "path": "book-06/page-05.html"
        }
      ]
    },
    {
      "num": 7,
      "slug": "book-07",
      "title": "שִׁיר שְׁבִיעִי (η – אֵטָא)",
      "intro": "book-07/index.html",
      "pages": [
        {
          "num": 1,
          "title": "עֲרָפֶל אַתֵנָה וְיִחוּסָהּ שֶׁל הַמַּלְכָּה אֲרֵטָה",
          "path": "book-07/page-01.html"
        },
        {
          "num": 2,
          "title": "פְּלָאֵי אַרְמוֹן אַלְקִינוֹאוֹס וְהַגַּן הַנִּצְחִי",
          "path": "book-07/page-02.html"
        },
        {
          "num": 3,
          "title": "תַּחֲנוּנֵי אוֹדִיסֵאוּס לַאֲרֵטָה וְקַבָּלַת הַפָּנִים",
          "path": "book-07/page-03.html"
        },
        {
          "num": 4,
          "title": "תְּשׁוּבַת אוֹדִיסֵאוּס, חֲקִירַת אֲרֵטָה וְסִפּוּר אוֹגִיגְיָה",
          "path": "book-07/page-04.html"
        },
        {
          "num": 5,
          "title": "כְּבוֹד נַאוּסִיקָאָה, הַצָּעַת הַמֶּלֶךְ וְהַשֵּׁנָה בָּאַרְמוֹן",
          "path": "book-07/page-05.html"
        }
      ]
    },
    {
      "num": 8,
      "slug": "book-08",
      "title": "שִׁיר שְׁמִינִי (θ – תֵּטָא)",
      "intro": "book-08/index.html",
      "pages": [
        {
          "num": 1,
          "title": "אֲסֵפַת הַפַּאיָאקִים וַהֲכָנַת הַסְּפִינָה",
          "path": "book-08/page-01.html"
        },
        {
          "num": 2,
          "title": "שִׁיר דֵּמוֹדוֹקוֹס הָרִאשׁוֹן וְתַחֲרֻיּוֹת הָאֶתְלֶטִיקָה",
          "path": "book-08/page-02.html"
        },
        {
          "num": 3,
          "title": "עֶלְבּוֹן אֶוּרִיאָלוֹס וַהֲטָלַת הַדִּיסְקוֹס",
          "path": "book-08/page-03.html"
        },
        {
          "num": 4,
          "title": "דְּבַר אַלְקִינוֹאוֹס וְרֶשֶׁת הֵפַיְסְטוֹס",
          "path": "book-08/page-04.html"
        },
        {
          "num": 5,
          "title": "צְחוֹק הָאֵלִים וְשִׁחְרוּר אָרֵס וְאַפְרוֹדִיטֵה",
          "path": "book-08/page-05.html"
        },
        {
          "num": 6,
          "title": "מְחוֹל הַכַּדּוּר, פִּיּוּס אֶוּרִיאָלוֹס וּמַתְּנוֹת הַפְּרֵדָה",
          "path": "book-08/page-06.html"
        },
        {
          "num": 7,
          "title": "פְּרֵדָה מִנַּאוּסִיקָאָה וְשִׁיר סוּס הָעֵץ",
          "path": "book-08/page-07.html"
        },
        {
          "num": 8,
          "title": "דִּמְעַת הַגִּבּוֹר וּשְׁאֵלַת אַלְקִינוֹאוֹס",
          "path": "book-08/page-08.html"
        }
      ]
    },
    {
      "num": 9,
      "slug": "book-09",
      "title": "שִׁיר תְּשִׁיעִי (ι – יוֹטָא)",
      "intro": "book-09/index.html",
      "pages": [
        {
          "num": 1,
          "title": "חֲשִׂיפַת שֵׁם אוֹדִיסֵאוּס, אִיתָקָה וּקְרַב הַקִּיקוֹנִים",
          "path": "book-09/page-01.html"
        },
        {
          "num": 2,
          "title": "סְעָרַת כֵּף מָלֵאָה, אוֹכְלֵי הַלּוֹטוֹס וְאִי הָעִזִּים",
          "path": "book-09/page-02.html"
        },
        {
          "num": 3,
          "title": "הַצַּיִד בָּאִי, מְעָרַת הָעֲנָק וְיֵין מָרוֹן",
          "path": "book-09/page-03.html"
        },
        {
          "num": 4,
          "title": "בִּמְעָרַת פּוֹלִיפֶּמוֹס וּבוּז הָעֲנָק לְחֹק הַקְּסֶנְיָה",
          "path": "book-09/page-04.html"
        },
        {
          "num": 5,
          "title": "הַזְּוָעָה בַּמְּעָרָה, כְּלוֹנְס הַזַּיִת וְהַיַּיִן הַמְּשַׁכֵּר",
          "path": "book-09/page-05.html"
        },
        {
          "num": 6,
          "title": "״שׁוּם־אִישׁ״, עִוּוּר הַקִּיקְלוֹפּ וּתְחֻבּוּלַת הַשֵּׁם",
          "path": "book-09/page-06.html"
        },
        {
          "num": 7,
          "title": "הַבְּרִיחָה תַּחַת הָאֵילִים וְהַקְּרִיאָה הָרִאשׁוֹנָה מִן הַיָּם",
          "path": "book-09/page-07.html"
        },
        {
          "num": 8,
          "title": "הִתְגָּרוּת אוֹדִיסֵאוּס, נְבוּאַת טֵלֶמוֹס וְקִלְלַת פּוֹסֵידוֹן",
          "path": "book-09/page-08.html"
        }
      ]
    },
    {
      "num": 10,
      "slug": "book-10",
      "title": "שִׁיר עֲשִׂירִי (κ – קַפָּא)",
      "intro": "book-10/index.html",
      "pages": [
        {
          "num": 1,
          "title": "אִי אָיוֹלוֹס וְנֹאד הָרוּחוֹת",
          "path": "book-10/page-01.html"
        },
        {
          "num": 2,
          "title": "טֵלֶפִּילוֹס וְטֶבַח הַלַּיְסְטְרִיגוֹנִים",
          "path": "book-10/page-02.html"
        },
        {
          "num": 3,
          "title": "הָאִי אַיָּאיָה, צַיִד הָאַיָּל וְחֲלֻקַּת הַצֶּוֶת",
          "path": "book-10/page-03.html"
        },
        {
          "num": 4,
          "title": "הֵיכַל קִירְקֵה, הַכִּשּׁוּף וְשׁוּב אֶוּרִילוֹכוֹס",
          "path": "book-10/page-04.html"
        },
        {
          "num": 5,
          "title": "הֶרְמֵס, עֵשֶׂב הַמּוֹלִי וְהַכְנָעַת קִירְקֵה",
          "path": "book-10/page-05.html"
        },
        {
          "num": 6,
          "title": "הַמִּשְׁתֶּה, הַתָּרַת הַכִּשּׁוּף וְהַשִּׁיבָה אֶל הַחוֹף",
          "path": "book-10/page-06.html"
        },
        {
          "num": 7,
          "title": "מֶרֶד אֶוּרִילוֹכוֹס, שְׁנַת הַשְּׁהִיָּה וּצַו הַיְּרִידָה לַשְּׁאוֹל",
          "path": "book-10/page-07.html"
        },
        {
          "num": 8,
          "title": "הוֹרָאוֹת הַנֶּקְיָה, מוֹת אֶלְפֵּנוֹר וְהַיְּצִיאָה לַשְּׁאוֹל",
          "path": "book-10/page-08.html"
        }
      ]
    },
    {
      "num": 11,
      "slug": "book-11",
      "title": "שִׁיר אַחַד־עָשָׂר (λ – לַמְבְּדָא)",
      "intro": "book-11/index.html",
      "pages": [
        {
          "num": 1,
          "title": "אֶרֶץ הַקִּימֶרִים, טֶקֶס הַנֶּקְיָה וְרוּחַ אֶלְפֵּנוֹר",
          "path": "book-11/page-01.html"
        },
        {
          "num": 2,
          "title": "נְבוּאַת טֵירֶסִיאָס הָעִוֵּר",
          "path": "book-11/page-02.html"
        },
        {
          "num": 3,
          "title": "הַמִּפְגָּשׁ עִם הָאֵם אַנְטִיקְלֵיאָה וּשְׁלוֹשֶׁת הַחִבּוּקִים",
          "path": "book-11/page-03.html"
        },
        {
          "num": 4,
          "title": "תַּהֲלוּכַת הָאִמָּהוֹת (א׳): טִירוֹ, אֶפִּיקַסְטֵה, כְּלוֹרִיס וְלֵדָה",
          "path": "book-11/page-04.html"
        },
        {
          "num": 5,
          "title": "תַּהֲלוּכַת הָאִמָּהוֹת (ב׳) וְהַהַפְסָקָה בְּאַרְמוֹן אַלְקִינוֹאוֹס",
          "path": "book-11/page-05.html"
        },
        {
          "num": 6,
          "title": "רוּחַ אֲגַמֶמְנוֹן: רֶצַח הַמֶּלֶךְ, אַזְהָרַת הַנָּשִׁים וְגוֹרַל אוֹרֶסְטֵס",
          "path": "book-11/page-06.html"
        },
        {
          "num": 7,
          "title": "רוּחַ אֲכִילֵס: קַדְרוּת הַמָּוֶת וּתְהִלַּת בְּנוֹ נֶאוֹפְּטוֹלֶמוֹס",
          "path": "book-11/page-07.html"
        },
        {
          "num": 8,
          "title": "שְׁתִיקַת אַיָּאס, מִשְׁפַּט מִינוֹס וְעָנְשֵׁי הַחוֹטְאִים",
          "path": "book-11/page-08.html"
        },
        {
          "num": 9,
          "title": "צֵל הֶרַקְלֵס, אֵימַת הַגּוֹרְגוֹנָה וְהַהַפְלָגָה מִן הַשְּׁאוֹל",
          "path": "book-11/page-09.html"
        }
      ]
    },
    {
      "num": 12,
      "slug": "book-12",
      "title": "שִׁיר שְׁנֵים־עָשָׂר (μ – מוּ)",
      "intro": "book-12/index.html",
      "pages": [
        {
          "num": 1,
          "title": "קְבוּרַת אֶלְפֵּנוֹר, מִשְׁתֵּה קִירְקֵה וְאַזְהָרוֹת הַסִּירֶנוֹת וְהַפְּלַנְקְטוֹת",
          "path": "book-12/page-01.html"
        },
        {
          "num": 2,
          "title": "תֵּאוּר סְקִילָה וְכָרִיבְּדִיס וְאַזְהָרַת אִי הַשֶּׁמֶשׁ",
          "path": "book-12/page-02.html"
        },
        {
          "num": 3,
          "title": "הַהַפְלָגָה מֵאַיָּאיָה וְשִׁירַת הַסִּירֶנוֹת",
          "path": "book-12/page-03.html"
        },
        {
          "num": 4,
          "title": "בֵּין סְקִילָה לְכָרִיבְּדִיס: חֲטִיפַת שֵׁשֶׁת הָרֵעִים",
          "path": "book-12/page-04.html"
        },
        {
          "num": 5,
          "title": "הָאִי תְּרִינָאקְיָה, מֶרֶד אֶוּרִילוֹכוֹס וּשְׁבוּעַת הָרֵעִים",
          "path": "book-12/page-05.html"
        },
        {
          "num": 6,
          "title": "הָרָעָב, שְׁחִיטַת פָּרוֹת הֵלְיוֹס וְזַעַם הַשֶּׁמֶשׁ בָּאוֹלִימְפּוּס",
          "path": "book-12/page-06.html"
        },
        {
          "num": 7,
          "title": "בְּרַק זֵאוּס, טְבִיעַת הַצֶּוֶת, עֵץ הַתְּאֵנָה וְהַגָּעָה לְאוֹגִיגְיָה",
          "path": "book-12/page-07.html"
        }
      ]
    },
    {
      "num": 13,
      "slug": "book-13",
      "title": "שִׁיר שְׁלֹשָׁה־עָשָׂר (ν – נוּ)",
      "intro": "book-13/index.html",
      "pages": [
        {
          "num": 1,
          "title": "פְּרֵדָה מֵאַרְמוֹן הַפַּאיָאקִים: מַתְּנוֹת הַפְּרֵדָה, דִּמּוּי הַחוֹרֵשׁ וְבִרְכַּת אֲרֵטָה",
          "path": "book-13/page-01.html"
        },
        {
          "num": 2,
          "title": "הַהַפְלָגָה בַּשֵּׁנָה, נְמַל פּוֹרְקִיס, מְעָרַת הַנִּימְפוֹת וְהַנְּחִיתָה בְּאִיתָקָה",
          "path": "book-13/page-02.html"
        },
        {
          "num": 3,
          "title": "זַעַם פּוֹסֵידוֹן, הִתְאַבְּנוּת סְפִינַת הַפַּאיָאקִים וּנְבוּאַת אַלְקִינוֹאוֹס",
          "path": "book-13/page-03.html"
        },
        {
          "num": 4,
          "title": "הַיְּקִיצָה בָּעֲרָפֶל, קִינַת אוֹדִיסֵאוּס וְהַמִּפְגָּשׁ עִם ״הָרוֹעֶה הַצָּעִיר״",
          "path": "book-13/page-04.html"
        },
        {
          "num": 5,
          "title": "״הַשֶּׁקֶר הַכְּרֵתִי״ הָרִאשׁוֹן, חִיּוּךְ אַתֵנָה וְהִתְגַּלּוּת הָאֵלָה",
          "path": "book-13/page-05.html"
        },
        {
          "num": 6,
          "title": "פִּזּוּר הָעֲרָפֶל, נְשִׁיקַת אַדְמַת אִיתָקָה וְהַטְמָנַת הָאוֹצָרוֹת בַּמְּעָרָה",
          "path": "book-13/page-06.html"
        },
        {
          "num": 7,
          "title": "מוֹעֶצֶת עֵץ הַזַּיִת, תָּכְנִית הַנְּקָמָה וְהַתַּחְפֹּשֶׂת לְקַבְּצָן זָקֵן",
          "path": "book-13/page-07.html"
        }
      ]
    },
    {
      "num": 14,
      "slug": "book-14",
      "title": "שִׁיר אַרְבָּעָה־עָשָׂר (ξ – קְסִי)",
      "intro": "book-14/index.html",
      "pages": [
        {
          "num": 1,
          "title": "הַדֶּרֶךְ אֶל חֲצַר אֶוּמָיוֹס, תְּקִיפַת הַכְּלָבִים וּמִצְוַת הַכְנָסַת הָאוֹרְחִים",
          "path": "book-14/page-01.html"
        },
        {
          "num": 2,
          "title": "סְעֻדַּת הַחֲזִירִים הַצְּעִירִים, גַּזְלָנוּת הַמְּחַזְּרִים וְעָשְׁרוֹ שֶׁל אוֹדִיסֵאוּס",
          "path": "book-14/page-02.html"
        },
        {
          "num": 3,
          "title": "גַּעְגּוּעֵי אֶוּמָיוֹס, שְׁבוּעַת הַשִּׁיבָה וְהַדְּאָגָה לְטֵלֵמָאכוֹס",
          "path": "book-14/page-03.html"
        },
        {
          "num": 4,
          "title": "״הַשֶּׁקֶר הַכְּרֵתִי״ הַגָּדוֹל (א׳): בֶּן קַסְטוֹר, טְרוֹיָה וְהַתְּבוּסָה בְּמִצְרַיִם",
          "path": "book-14/page-04.html"
        },
        {
          "num": 5,
          "title": "״הַשֶּׁקֶר הַכְּרֵתִי״ הַגָּדוֹל (ב׳): הַסּוֹחֵר הַפִינִיקִי, מֶלֶךְ תֶּסְפְּרוֹטְיָה וְאוֹרָקֶל דּוֹדוֹנָה",
          "path": "book-14/page-05.html"
        },
        {
          "num": 6,
          "title": "הַבַּדַּאי הָאֵיטוֹלִי, אִי־הָאֵמוּן שֶׁל אֶוּמָיוֹס וְהִתְעָרְבוּת הַמָּצוֹק",
          "path": "book-14/page-06.html"
        },
        {
          "num": 7,
          "title": "זֶבַח הַחֲזִיר בֶּן־חָמֵשׁ הַשָּׁנִים, נֵתַח הַכָּבוֹד וּסְעֻדַּת הָעֶרֶב",
          "path": "book-14/page-07.html"
        },
        {
          "num": 8,
          "title": "לֵיל הַסְּעָרָה, מְשַׁל הַגְּלִימָה תַּחַת חוֹמוֹת טְרוֹיָה וְשְׁמִירַת אֶוּמָיוֹס",
          "path": "book-14/page-08.html"
        }
      ]
    },
    {
      "num": 15,
      "slug": "book-15",
      "title": "שִׁיר חֲמִשָּׁה־עָשָׂר (ο – אוֹמִיקְרוֹן)",
      "intro": "book-15/index.html",
      "pages": [
        {
          "num": 1,
          "title": "הִתְגַּלּוּת אַתֵנָה בִּסְפַּרְטָה, אַזְהָרַת הַמַּאֲרָב וּבַקָּשַׁת הַפְּרֵדָה",
          "path": "book-15/page-01.html"
        },
        {
          "num": 2,
          "title": "חָכְמַת הַקְּסֶנְיָה שֶׁל מֶנֶלָאוֹס, גְּבִיעַ הַזָּהָב וּגְלִימַת הֶלֶנָה",
          "path": "book-15/page-02.html"
        },
        {
          "num": 3,
          "title": "סְעֻדַּת הַפְּרֵדָה, אוֹת הַנֶּשֶׁר וּנְבוּאַת הֶלֶנָה וְהַמַּסָּע לְפִּילוֹס",
          "path": "book-15/page-03.html"
        },
        {
          "num": 4,
          "title": "הַחוֹזֶה תֵאוֹקְלִימֶנוֹס, שׁוֹשֶׁלֶת מֶלַמְפּוּס וְהַהַפְלָגָה הַלֵּילִית",
          "path": "book-15/page-04.html"
        },
        {
          "num": 5,
          "title": "מִבְחַן אוֹדִיסֵאוּס בַּבִּקְתָּה, יְגוֹן לָאֶרְטֵס וְנַעֲרוּת אֶוּמָיוֹס עִם קְטִימֶנֵה",
          "path": "book-15/page-05.html"
        },
        {
          "num": 6,
          "title": "סִפּוּר אֶוּמָיוֹס (א׳): הָאִי סִירְיָה, הַמֶּלֶךְ קְטֵסִיוֹס וְהָאוֹמֶנֶת הַפִינִיקִית",
          "path": "book-15/page-06.html"
        },
        {
          "num": 7,
          "title": "סִפּוּר אֶוּמָיוֹס (ב׳): מַחֲרֹזֶת הָעִנְבָּר, הַחֲטִיפָה וְהַמְּכִירָה לְלָאֶרְטֵס",
          "path": "book-15/page-07.html"
        },
        {
          "num": 8,
          "title": "הַנְּחִיתָה בְּאִיתָקָה, אוֹת הַנֵּץ שֶׁל אַפּוֹלוֹן וְהַדֶּרֶךְ אֶל בִּקְתַּת אֶוּמָיוֹס",
          "path": "book-15/page-08.html"
        }
      ]
    },
    {
      "num": 16,
      "slug": "book-16",
      "title": "שִׁיר שִׁשָּׁה־עָשָׂר (π – פִּי)",
      "intro": "book-16/index.html",
      "pages": [
        {
          "num": 1,
          "title": "בּוֹא טֵלֵמָאכוֹס לַבִּקְתָּה, קַבָּלַת הַפָּנִים שֶׁל אֶוּמָיוֹס וּשְׁאֵלַת הַזָּר",
          "path": "book-16/page-01.html"
        },
        {
          "num": 2,
          "title": "זַעַם אוֹדִיסֵאוּס, שׁוֹשֶׁלֶת הַבָּנִים הַיְּחִידִים וּשְׁלִיחוּת אֶוּמָיוֹס אֶל פֶּנֶלוֹפָּה",
          "path": "book-16/page-02.html"
        },
        {
          "num": 3,
          "title": "הִתְגַּלּוּת אַתֵנָה, הִתְוַדְּעוּת הָאָב וְהַבֵּן וּבְכִי הַנְּשָׁרִים",
          "path": "book-16/page-03.html"
        },
        {
          "num": 4,
          "title": "סְפִירַת מֵאָה וּשְׁמוֹנָה הַמְּחַזְּרִים וּבְנֵי־הַבְּרִית הָאוֹלִימְפִּיִּים",
          "path": "book-16/page-04.html"
        },
        {
          "num": 5,
          "title": "תָּכְנִית הַנְּקָמָה: הַסְתָּרַת כְּלֵי הַנֶּשֶׁק, הָאִפּוּק וְסוֹד הַשִּׁיבָה",
          "path": "book-16/page-05.html"
        },
        {
          "num": 6,
          "title": "כִּשְׁלוֹן הַמַּאֲרָב, מְזִמַּת אַנְטִינוֹאוֹס וּמוּסַר אַמְפִינוֹמוֹס",
          "path": "book-16/page-06.html"
        },
        {
          "num": 7,
          "title": "תּוֹכַחַת פֶּנֶלוֹפָּה, צְבִיעוּת אֶוּרִימָאכוֹס וְהַחִיּוּךְ הַסּוֹדִי בַּבִּקְתָּה",
          "path": "book-16/page-07.html"
        }
      ]
    }
  ]
};

  const style = document.createElement('style');
  style.textContent = `
    .ody-fab-group {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 950;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      direction: rtl;
    }
    .ody-fab {
      background: #2b211a;
      color: #f4dfb6;
      border: 2px solid #b08338;
      border-radius: 999px;
      padding: 0.6rem 1.15rem;
      font-family: 'Heebo', sans-serif;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0,0,0,0.3);
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .ody-fab:hover { background: #3e2f24; transform: translateY(-2px); }
    .ody-fab-search {
      background: #8b3a2b;
      color: #fcf9f2;
      border-color: #b08338;
    }
    .ody-fab-search:hover { background: #a34534; }
    @media (max-width: 520px) {
      .ody-fab-group { bottom: 14px; right: 12px; gap: 0.4rem; }
      .ody-fab { padding: 0.52rem 0.9rem; font-size: 0.88rem; }
    }
    .ody-drawer-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(20, 16, 13, 0.55);
      z-index: 960;
    }
    .ody-drawer-backdrop.open { display: block; }
    .ody-drawer {
      position: fixed;
      top: 0;
      right: -350px;
      width: min(330px, 88vw);
      height: 100vh;
      background: #fcf9f2;
      border-left: 3px solid #b08338;
      box-shadow: -8px 0 24px rgba(0,0,0,0.22);
      z-index: 970;
      transition: right 0.25s ease;
      overflow-y: auto;
      padding: 1.25rem;
      direction: rtl;
      font-family: 'Heebo', sans-serif;
      color: #231d18;
    }
    .ody-drawer.open { right: 0; }
    .ody-drawer-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #d8ccb8;
      padding-bottom: 0.75rem;
      margin-bottom: 1rem;
    }
    .ody-drawer-head h3 {
      margin: 0;
      font-family: 'Frank Ruhl Libre', serif;
      font-size: 1.25rem;
      color: #8b3a2b;
    }
    .ody-drawer-close {
      background: transparent;
      border: 1px solid #d8ccb8;
      border-radius: 6px;
      padding: 0.2rem 0.6rem;
      cursor: pointer;
      font-size: 1rem;
      color: #231d18;
    }
    .ody-drawer a {
      display: block;
      text-decoration: none;
      color: #231d18;
      padding: 0.42rem 0.6rem;
      border-radius: 6px;
      font-size: 0.92rem;
    }
    .ody-drawer a:hover { background: #efe7d6; color: #8b3a2b; }
    .ody-drawer-section { margin-top: 0.5rem; }
    .ody-drawer-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 0.9rem 0 0.45rem;
      padding-top: 0.65rem;
      border-top: 1px dashed #d8ccb8;
    }
    .ody-drawer-toolbar-title {
      font-size: 0.82rem;
      font-weight: 700;
      color: #8b3a2b;
      letter-spacing: 0.2px;
    }
    .ody-drawer-toggle-all {
      background: #efe7d6;
      color: #8b3a2b;
      border: 1px solid #b08338;
      border-radius: 5px;
      padding: 0.18rem 0.6rem;
      font-family: 'Heebo', sans-serif;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .ody-drawer-toggle-all:hover {
      background: #8b3a2b;
      color: #fcf9f2;
      border-color: #8b3a2b;
    }
    .ody-drawer-book-row {
      display: flex;
      align-items: stretch;
      background: #efe7d6;
      border-right: 3px solid #b08338;
      border-radius: 6px;
      margin-top: 0.5rem;
      overflow: hidden;
    }
    .ody-drawer-book-row.is-active {
      background: #f3e2c2;
      border-right-color: #8b3a2b;
    }
    .ody-drawer-book-link {
      flex: 1;
      font-family: 'Frank Ruhl Libre', serif;
      font-weight: 700;
      color: #2b211a;
      border-radius: 0 !important;
      padding: 0.46rem 0.6rem !important;
    }
    .ody-drawer-book-link:hover {
      background: rgba(176, 131, 56, 0.16) !important;
      color: #8b3a2b !important;
    }
    .ody-drawer-book-toggle {
      background: transparent;
      border: none;
      border-right: 1px solid #d8ccb8;
      color: #5a4d41;
      width: 2.25rem;
      flex-shrink: 0;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .ody-drawer-book-toggle:hover {
      background: rgba(139, 58, 43, 0.12);
      color: #8b3a2b;
    }
    .ody-drawer-book-toggle .ody-chevron {
      display: inline-block;
      transition: transform 0.2s ease;
    }
    .ody-drawer-book-toggle[aria-expanded="false"] .ody-chevron {
      transform: rotate(90deg);
    }
    .ody-drawer-pages {
      padding-right: 0.75rem;
      margin-top: 0.2rem;
    }
    .ody-drawer-pages.collapsed {
      display: none;
    }
    .ody-drawer-pages a { font-size: 0.85rem; color: #5a4d41; }
    .ody-drawer-pages a.ody-drawer-subitem {
      padding-right: 1.35rem;
      font-size: 0.82rem;
    }
    .ody-drawer-sec-label {
      color: #8b3a2b;
      font-weight: 700;
      margin-left: 0.25rem;
    }
    .ody-drawer-group-title {
      margin: 0.95rem 0 0.35rem;
      padding-top: 0.65rem;
      border-top: 1px dashed #d8ccb8;
      font-size: 0.8rem;
      font-weight: 700;
      color: #8b3a2b;
      letter-spacing: 0.2px;
    }
    .ody-drawer a.ody-active {
      background: #f3e2c2;
      color: #8b3a2b;
      font-weight: 700;
      border-right: 3px solid #8b3a2b;
    }
    .ody-drawer-book-row .ody-drawer-book-link.ody-active {
      border-right: none;
    }
  `;
  document.head.appendChild(style);

  const fabGroup = document.createElement('div');
  fabGroup.className = 'ody-fab-group';

  const fab = document.createElement('button');
  fab.className = 'ody-fab';
  fab.type = 'button';
  fab.textContent = '☰ תוכן העניינים';

  const searchFab = document.createElement('button');
  searchFab.className = 'ody-fab ody-fab-search';
  searchFab.type = 'button';
  searchFab.textContent = '🔍 חיפוש';
  searchFab.title = 'חיפוש בשירה ובביאורים (Ctrl+K או /)';
  searchFab.setAttribute('aria-label', 'פתח חיפוש באתר האודיסאה');

  fabGroup.appendChild(fab);
  fabGroup.appendChild(searchFab);

  const backdrop = document.createElement('div');
  backdrop.className = 'ody-drawer-backdrop';

  const drawer = document.createElement('aside');
  drawer.className = 'ody-drawer';
  drawer.innerHTML = `
    <div class="ody-drawer-head">
      <h3>תוכן העניינים — ניווט מהיר</h3>
      <button class="ody-drawer-close" type="button" aria-label="סגור">✕</button>
    </div>
    <a href="${root}index.html" data-rel="index.html"><strong>🏠 שער הספר (דף הבית)</strong></a>
    <a href="${root}search.html" data-rel="search.html"><strong>🔍 חיפוש בשירה ובביאורים</strong></a>
    <div class="ody-drawer-section" id="odyGuidesContainer"></div>
    <div class="ody-drawer-toolbar">
      <span class="ody-drawer-toolbar-title">שירים 1–${tocData.books.length}</span>
      <button class="ody-drawer-toggle-all" id="odyToggleAll" type="button">הרחב הכול</button>
    </div>
    <div class="ody-drawer-section" id="odyTocContainer"></div>
  `;

  document.body.appendChild(fabGroup);
  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const close = () => { drawer.classList.remove('open'); backdrop.classList.remove('open'); };
  fab.addEventListener('click', () => { drawer.classList.add('open'); backdrop.classList.add('open'); });
  backdrop.addEventListener('click', close);
  drawer.querySelector('.ody-drawer-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) close();
  });

  const currentPath = window.location.pathname.replace(/\/$/, '/index.html');
  const isSearchPage = currentPath.endsWith('/search.html');
  const isCurrentRel = (relPath) => {
    if (relPath === 'index.html') {
      return !root && currentPath.endsWith('/index.html') && !/\/book-\d+\//.test(currentPath);
    }
    return currentPath.endsWith('/' + relPath);
  };
  const markActive = (link, relPath) => {
    if (isCurrentRel(relPath)) {
      link.classList.add('ody-active');
      link.setAttribute('aria-current', 'page');
      return true;
    }
    return false;
  };

  drawer.querySelectorAll('a[data-rel]').forEach(a => markActive(a, a.getAttribute('data-rel')));

  const guidesBox = drawer.querySelector('#odyGuidesContainer');
  const box = drawer.querySelector('#odyTocContainer');
  const toggleAllBtn = drawer.querySelector('#odyToggleAll');
  const collapsibleGroups = [];
  const guideSectionLinks = [];
  let addedIntroOnlyHeader = false;

  const syncToggleAllLabel = () => {
    const anyCollapsed = collapsibleGroups.some(g => g.pagesEl.classList.contains('collapsed'));
    toggleAllBtn.textContent = anyCollapsed ? 'הרחב הכול' : 'כווץ הכול';
  };

  const setGroupExpanded = (group, expanded) => {
    group.pagesEl.classList.toggle('collapsed', !expanded);
    group.btnEl.setAttribute('aria-expanded', String(expanded));
  };

  const syncGuideHashActive = () => {
    const currentHash = window.location.hash;
    guideSectionLinks.forEach(({ linkEl, basePath, hash }) => {
      const isMatch = isCurrentRel(basePath) && currentHash === hash;
      linkEl.classList.toggle('ody-active', isMatch);
      if (isMatch) {
        linkEl.setAttribute('aria-current', 'location');
      } else {
        linkEl.removeAttribute('aria-current');
      }
    });
  };

  (tocData.guides || []).forEach(guide => {
    const hasSections = guide.sections && guide.sections.length > 0;
    const row = document.createElement('div');
    row.className = 'ody-drawer-book-row';

    const gLink = document.createElement('a');
    gLink.className = 'ody-drawer-book-link';
    gLink.href = root + guide.path;
    gLink.textContent = guide.title;
    row.appendChild(gLink);

    if (hasSections) {
      const sectionsId = `ody-guide-${guide.slug}`;
      const sWrap = document.createElement('div');
      sWrap.className = 'ody-drawer-pages';
      sWrap.id = sectionsId;

      let hasActiveSection = false;
      guide.sections.forEach(sec => {
        const sl = document.createElement('a');
        sl.href = root + sec.path;
        if (sec.label === '•') sl.className = 'ody-drawer-subitem';
        if (sec.label) {
          const lbl = document.createElement('span');
          lbl.className = 'ody-drawer-sec-label';
          lbl.textContent = sec.label === '•' ? '•' : `${sec.label}:`;
          sl.appendChild(lbl);
          sl.appendChild(document.createTextNode(' ' + sec.title));
        } else {
          sl.textContent = sec.title;
        }

        const hashIdx = sec.path.indexOf('#');
        const basePath = hashIdx >= 0 ? sec.path.slice(0, hashIdx) : sec.path;
        const hash = hashIdx >= 0 ? sec.path.slice(hashIdx) : '';
        if (hash) {
          guideSectionLinks.push({ linkEl: sl, basePath, hash });
          sl.addEventListener('click', () => {
            if (isCurrentRel(basePath)) close();
          });
        } else if (markActive(sl, sec.path)) {
          hasActiveSection = true;
        }
        sWrap.appendChild(sl);
      });

      const isDirectActive = isCurrentRel(guide.path);
      const isGuideActive = isDirectActive || hasActiveSection;
      if (isDirectActive && !hasActiveSection) {
        markActive(gLink, guide.path);
      }
      if (isGuideActive) row.classList.add('is-active');

      const tBtn = document.createElement('button');
      tBtn.className = 'ody-drawer-book-toggle';
      tBtn.type = 'button';
      tBtn.setAttribute('aria-controls', sectionsId);
      tBtn.setAttribute('aria-label', `כווץ או הרחב חלקי ${guide.title}`);
      tBtn.innerHTML = '<span class="ody-chevron" aria-hidden="true">▾</span>';

      const group = { btnEl: tBtn, pagesEl: sWrap };
      collapsibleGroups.push(group);
      setGroupExpanded(group, isGuideActive);

      tBtn.addEventListener('click', () => {
        const isCurrentlyCollapsed = sWrap.classList.contains('collapsed');
        setGroupExpanded(group, isCurrentlyCollapsed);
        syncToggleAllLabel();
      });

      row.appendChild(tBtn);
      guidesBox.appendChild(row);
      guidesBox.appendChild(sWrap);
    } else {
      const isGuideActive = markActive(gLink, guide.path);
      if (isGuideActive) row.classList.add('is-active');
      guidesBox.appendChild(row);
    }
  });

  syncGuideHashActive();
  window.addEventListener('hashchange', syncGuideHashActive);

  tocData.books.forEach(book => {
    const hasPages = book.pages && book.pages.length > 0;

    if (!hasPages && !addedIntroOnlyHeader) {
      const grp = document.createElement('div');
      grp.className = 'ody-drawer-group-title';
      grp.textContent = 'מבואות שירים (עמודי הקריאה בקרוב)';
      box.appendChild(grp);
      addedIntroOnlyHeader = true;
    }

    const row = document.createElement('div');
    row.className = 'ody-drawer-book-row';

    const bLink = document.createElement('a');
    bLink.className = 'ody-drawer-book-link';
    bLink.href = root + book.intro;
    bLink.textContent = book.title + ' — מבוא';
    const isIntroActive = markActive(bLink, book.intro);
    if (isIntroActive) row.classList.add('is-active');
    row.appendChild(bLink);

    if (hasPages) {
      const pagesId = `ody-pages-${book.slug}`;
      const pWrap = document.createElement('div');
      pWrap.className = 'ody-drawer-pages';
      pWrap.id = pagesId;

      let hasActivePage = false;
      book.pages.forEach(pg => {
        const pl = document.createElement('a');
        pl.href = root + pg.path;
        pl.textContent = `עמוד ${pg.num}: ${pg.title}`;
        if (markActive(pl, pg.path)) hasActivePage = true;
        pWrap.appendChild(pl);
      });

      const isExpandedByDefault = isIntroActive || hasActivePage;
      const tBtn = document.createElement('button');
      tBtn.className = 'ody-drawer-book-toggle';
      tBtn.type = 'button';
      tBtn.setAttribute('aria-controls', pagesId);
      tBtn.setAttribute('aria-label', `כווץ או הרחב עמודי ${book.title}`);
      tBtn.innerHTML = '<span class="ody-chevron" aria-hidden="true">▾</span>';

      const group = { btnEl: tBtn, pagesEl: pWrap };
      collapsibleGroups.push(group);
      setGroupExpanded(group, isExpandedByDefault);

      tBtn.addEventListener('click', () => {
        const isCurrentlyCollapsed = pWrap.classList.contains('collapsed');
        setGroupExpanded(group, isCurrentlyCollapsed);
        syncToggleAllLabel();
      });

      row.appendChild(tBtn);
      box.appendChild(row);
      box.appendChild(pWrap);
    } else {
      box.appendChild(row);
    }
  });

  syncToggleAllLabel();
  toggleAllBtn.addEventListener('click', () => {
    const shouldExpand = collapsibleGroups.some(g => g.pagesEl.classList.contains('collapsed'));
    collapsibleGroups.forEach(g => setGroupExpanded(g, shouldExpand));
    syncToggleAllLabel();
  });

  // === טעינה עצלנית של מנוע החיפוש המורפולוגי (ללא fetch, תואם GitHub Pages ו־file://) ===
  const loadedScripts = {};
  const loadScript = (relSrc) => {
    const fullSrc = root + relSrc;
    if (loadedScripts[relSrc]) return loadedScripts[relSrc];
    loadedScripts[relSrc] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = fullSrc;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + fullSrc));
      document.head.appendChild(s);
    });
    return loadedScripts[relSrc];
  };

  let searchBundlePromise = null;
  let searchModalInstance = null;

  const ensureSearchReady = () => {
    if (searchBundlePromise) return searchBundlePromise;
    const pMorph = window.OdyMorph ? Promise.resolve() : loadScript('assets/js/hebrew-morph.js?v=2');
    searchBundlePromise = pMorph
      .then(() => window.OdySearch ? Promise.resolve() : loadScript('assets/js/search-engine.js?v=2'))
      .then(() => window.__ODY_SEARCH_DB__ ? Promise.resolve() : loadScript('assets/js/search-index.js?v=9'));
    return searchBundlePromise;
  };

  const openSearch = () => {
    if (isSearchPage) {
      const pageInput = document.querySelector('.ody-search-input');
      if (pageInput) { pageInput.focus(); pageInput.select(); }
      return;
    }
    close();
    const prevText = searchFab.textContent;
    if (!searchModalInstance) searchFab.textContent = 'טוען חיפוש…';
    ensureSearchReady()
      .then(() => {
        searchFab.textContent = prevText;
        if (!searchModalInstance) {
          const engine = window.OdySearch.createEngine(window.__ODY_SEARCH_DB__);
          searchModalInstance = window.OdySearch.createModal(engine, root);
        }
        searchModalInstance.open();
      })
      .catch(() => {
        searchFab.textContent = prevText;
        window.location.href = root + 'search.html';
      });
  };

  searchFab.addEventListener('click', openSearch);

  // קיצורי מקלדת: Ctrl+K / Cmd+K או "/" מחוץ לשדה קלט
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (
      e.key === '/' &&
      !e.ctrlKey && !e.metaKey && !e.altKey &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement && document.activeElement.tagName) || '')
    ) {
      e.preventDefault();
      openSearch();
    }
  });

  // הדגשה אוטומטית בעמוד היעד בהגעה מקישור תוצאת חיפוש (?q=...)
  if (!isSearchPage && window.location.search && /[?&]q=/.test(window.location.search)) {
    ensureSearchReady().then(() => {
      window.OdySearch.applyArrivalHighlight(window.__ODY_SEARCH_DB__.morph);
    }).catch(() => {});
  }
})();
