---
title: CANrange
slug: /canrange
description: "יצירת חיישן CANrange והחלת תצורה באמצעות DELib."
---

`frc.DELib26.CANBus.CANrange.CANrangeConstants` מחזיקה את כתובת ההתקן ואת התצורה של Phoenix. להעברת תצורת ברירת המחדל השתמשו ב־`new CANrangeConstants(id, bus)`. אפשר גם להעביר `CANrangeConfiguration` כפרמטר שלישי. שמרו את ההגדרות ב־`Constants` והעבירו אותן לבנאי של מימוש ה־IO.

`CANrangeConstants.createCANrange(constants)` יוצרת התקן לפי המזהה והרשת, מנקה תקלות שנשמרו ומחילה את התצורה דרך `PhoneixUtil.applyConfiguration`. היא מחזירה את אובייקט ה־`CANrange`. התוצאה של החלת התצורה אינה מוחזרת למשתמש במתודה הזאת.

מימוש ה־IO יכול לרענן את אות המרחק דרך `sensor.getDistance().refresh()` ולקרוא ממנו `Distance` באמצעות `getValue()`. ההמרה לערך מספרי תלויה ביחידה הנבחרת, למשל `distance.in(Units.Meters)`. מימוש שמסתמך על תקינות הקריאה צריך לבדוק את סטטוס האות. הגדרת סף שנמצא בתצורת המנגנון שייכת לקוד שמשתמש במרחק.

להסבר על מסלול המדידה ובחירת מימוש ראו [הכשרת חיישנים ו־IO](/docs/training/robot/sensors-and-io/sensor-io/).
