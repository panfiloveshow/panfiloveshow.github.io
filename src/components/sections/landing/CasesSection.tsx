import { useState } from 'react';
import { Check } from 'lucide-react';
import { SECTION_IDS } from '@/lib/anchors';

type SellerStory = {
  id: string;
  eyebrow: string;
  title: string;
  facts: string[];
  task: string[];
  solution: string[];
  result: [string, string][];
  timeline: string;
};

const caseStories: SellerStory[] = [
  {
    id: 'fashion',
    eyebrow: 'Бренд одежды',
    title: 'Продажи растут, а нужные размеры заканчиваются',
    facts: [
      'магазины на Wildberries',
      'ассортимент с размерной сеткой',
      'поставки планируются вручную раз в неделю',
    ],
    task: [
      'увидеть дефицит по размерам до потери продаж',
      'не рекламировать товары без достаточного запаса',
      'собирать план поставок без ручной сверки таблиц',
    ],
    solution: [
      'сопоставить остатки, продажи и расходы на рекламу',
      'проверять наличие критичных размеров',
      'учитывать наличие товара при планировании рекламы',
    ],
    result: [
      ['Наличие', 'доля товаров в дефиците'],
      ['Продажи', 'выручка за выбранный период'],
    ],
    timeline: 'Подключить магазин, загрузить историю и проверить остатки по размерам.',
  },
  {
    id: 'home',
    eyebrow: 'Товары для дома',
    title: 'Оборот большой, но часть ассортимента продаётся в минус',
    facts: [
      'собственное производство',
      'WB, Ozon и Яндекс Маркет',
      'комиссии и логистика считаются в разных отчётах',
    ],
    task: [
      'посчитать реальную прибыль каждого SKU',
      'найти товары, которые съедают оборотный капитал',
      'сформировать понятный план цен и производства',
    ],
    solution: [
      'собрать себестоимость, комиссии и возвраты по SKU',
      'сравнить товары по прибыли и оборачиваемости',
      'подготовить изменения цен и производственного плана',
    ],
    result: [
      ['Маржа', 'маржинальность каждого товара с учётом расходов'],
      ['Прибыль', 'количество убыточных товаров'],
    ],
    timeline: 'Загрузить продажи и расходы, заполнить себестоимость и открыть юнит-экономику.',
  },
  {
    id: 'agency',
    eyebrow: 'Агентство',
    title: 'Менеджеры тратят пятницу на сбор клиентских отчётов',
    facts: [
      'несколько кабинетов клиентов на Wildberries и Ozon',
      'команда менеджеров',
      'задачи, отчёты и переписка ведутся отдельно',
    ],
    task: [
      'собирать отчёты по всем кабинетам автоматически',
      'видеть просроченные задачи и ответственных',
      'давать клиенту понятный итог без десяти файлов',
    ],
    solution: [
      'собрать кабинеты и роли команды в одном пространстве',
      'согласовать единый формат еженедельного отчёта',
      'назначить задачи по рекламе и остаткам ответственным',
    ],
    result: [
      ['Время', 'сколько часов уходит на подготовку отчёта'],
      ['Задачи', 'доля выполненных в срок'],
    ],
    timeline: 'Подключить кабинеты, пригласить команду и назначить роли.',
  },
];

export function CasesSection() {
  const [active, setActive] = useState(0);
  const story = caseStories[active];
  return (
    <section id={SECTION_IDS.proof} className="product-section case-section">
      <div className="product-inner">
        <h2>Как продавцы используют Sellico</h2>
        <div className="case-options" role="group" aria-label="Выберите сценарий">
          {caseStories.map(({ id, eyebrow }, index) => (
            <button key={id} type="button" aria-pressed={index === active} onClick={() => setActive(index)}>{eyebrow}</button>
          ))}
        </div>
        <article aria-live="polite" className="case-detail">
          <div>
            <h3>{story.title}</h3>
            <p>{story.timeline}</p>
            <details key={story.id}>
              <summary>Условия и показатели</summary>
              <ul>{story.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
              <dl>
                {story.result.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            </details>
          </div>
          <div>
            <h4>Задачи продавца</h4>
            <ul>{story.task.map(item => <li key={item}>{item}</li>)}</ul>
          </div>
          <div>
            <h4>Что сделать в Sellico</h4>
            <ul>{story.solution.map(item => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
          </div>
        </article>
      </div>
    </section>
  );
}
