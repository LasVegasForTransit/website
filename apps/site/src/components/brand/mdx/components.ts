/**
 * The components a brand guide MDX page can use, passed to `<Content
 * components={...} />`. Markdown elements map to one fixed style each, so
 * prose in src/content/brand/ never picks its own type sizes. The rest are the
 * examples and blocks an MDX page can place by name without importing them.
 */
import BrandTable from '../BrandTable.astro';
import ActionsExample from '../examples/ActionsExample.astro';
import AlignmentExample from '../examples/AlignmentExample.astro';
import ColorCards from '../examples/ColorCards.astro';
import ColorSample from '../examples/ColorSample.astro';
import ColorSamples from '../examples/ColorSamples.astro';
import Inspiration from '../examples/Inspiration.astro';
import Inspirations from '../examples/Inspirations.astro';
import LogoBackgrounds from '../examples/LogoBackgrounds.astro';
import LogoClearSpace from '../examples/LogoClearSpace.astro';
import LogoKit from '../examples/LogoKit.astro';
import LogoPlacement from '../examples/LogoPlacement.astro';
import LogoSizes from '../examples/LogoSizes.astro';
import LogoVersions from '../examples/LogoVersions.astro';
import OrderExample from '../examples/OrderExample.astro';
import SpacingExample from '../examples/SpacingExample.astro';
import TypeSamples from '../examples/TypeSamples.astro';
import Guidance from '../BrandGuidance.astro';
import A from './A.astro';
import Card from './Card.astro';
import Cards from './Cards.astro';
import DesignPrinciple from './DesignPrinciple.astro';
import DesignPrinciples from './DesignPrinciples.astro';
import Do from './Do.astro';
import Dont from './Dont.astro';
import H2 from './H2.astro';
import H3 from './H3.astro';
import KeyFacts from './KeyFacts.astro';
import Ol from './Ol.astro';
import P from './P.astro';
import PrintH2 from './PrintH2.astro';
import PrintH3 from './PrintH3.astro';
import QuickCard from './QuickCard.astro';
import QuickColors from './QuickColors.astro';
import QuickStart from './QuickStart.astro';
import Statement from './Statement.astro';
import Statements from './Statements.astro';
import Strong from './Strong.astro';
import TopicCards from './TopicCards.astro';
import Ul from './Ul.astro';

const blocks = {
  ActionsExample,
  AlignmentExample,
  BrandTable,
  Card,
  Cards,
  ColorCards,
  ColorSample,
  ColorSamples,
  DesignPrinciple,
  DesignPrinciples,
  Do,
  Dont,
  Guidance,
  Inspiration,
  Inspirations,
  KeyFacts,
  LogoBackgrounds,
  LogoClearSpace,
  LogoKit,
  LogoPlacement,
  LogoSizes,
  LogoVersions,
  OrderExample,
  QuickCard,
  QuickColors,
  QuickStart,
  SpacingExample,
  Statement,
  Statements,
  TopicCards,
  TypeSamples,
};

const prose = { p: P, ul: Ul, ol: Ol, a: A, strong: Strong };

/** For a topic page, where the page title is the h1. */
export const brandMdxComponents = { ...blocks, ...prose, h2: H2, h3: H3 };

/** For the print guide, where each topic page sits under its own h2. */
export const brandPrintMdxComponents = { ...blocks, ...prose, h2: PrintH2, h3: PrintH3 };
