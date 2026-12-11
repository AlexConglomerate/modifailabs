import { api } from '../../api'
import { evalDto } from '../_validation/fields'

export const evalRouter = {
  evalOverview: api
    .output(evalDto.overview)
    .handler(({ context }) => context.injector.resolve('GetEvalOverviewUseCase').execute()),
  evalStart: api
    .input(evalDto.startInput)
    .output(evalDto.startOutput)
    .handler(({ context, input }) => context.injector.resolve('StartEvalRunUseCase').execute(input)),
  evalRun: api
    .input(evalDto.runInput)
    .output(evalDto.run)
    .handler(({ context, input }) => context.injector.resolve('GetEvalRunUseCase').execute(input)),
}
